//go:build windows && (amd64 || 386)

package sqlserver

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"
	"unicode"
	"unsafe"

	mssql "github.com/microsoft/go-mssqldb"
	"github.com/microsoft/go-mssqldb/integratedauth"
	"github.com/microsoft/go-mssqldb/msdsn"
	_ "github.com/microsoft/go-mssqldb/namedpipe"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"

	"sql-studio-backend/internal/model"
)

const localDBPasswordAuthenticator = "sqlstudio-localdb-password"

func init() {
	// An explicit SQL login skips the default WinSSPI provider, which interprets backslashes as domain logins.
	provider := integratedauth.ProviderFunc(func(msdsn.Config) (integratedauth.IntegratedAuthenticator, error) {
		return nil, nil
	})
	if err := integratedauth.SetIntegratedAuthenticationProvider(localDBPasswordAuthenticator, provider); err != nil {
		panic(err)
	}
}

func openLocalDB(ctx context.Context, instance, database string, connection model.Connection) (*sql.DB, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	// The LocalDB API resolves the private instance under the backend Windows account.
	if instance == "" || strings.ContainsAny(instance, `\/:;*?"<>|`) || strings.ContainsFunc(instance, unicode.IsControl) {
		return nil, errors.New("SQL Server LocalDB 实例名无效")
	}
	pipe, err := localDBPipe(instance)
	if err != nil {
		return nil, err
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	// LocalDB can return ENCRYPT_NOT_SUP on its local named pipe.
	options := url.Values{"database": {database}, "protocol": {"np"}, "encrypt": {"false"}}
	windowsAuth := connection.UsesWindowsAuthentication()
	if windowsAuth {
		options.Set("authenticator", "winsspi")
	} else {
		options.Set("authenticator", localDBPasswordAuthenticator)
	}
	address := url.URL{Scheme: "sqlserver", Host: "localhost", RawQuery: options.Encode()}
	config, err := msdsn.Parse(address.String())
	if err != nil {
		return nil, err
	}
	if !windowsAuth {
		config.User, config.Password = connection.Username, connection.Password
	}
	// Keep the Win32 local pipe prefix. \\localhost\pipe would go through SMB.
	for _, parser := range msdsn.ProtocolParsers {
		if parser.Protocol() == "np" {
			if err := parser.ParseServer(`\\.\pipe\`+pipe, &config); err != nil {
				return nil, err
			}
			return sql.OpenDB(mssql.NewConnectorConfig(config)), nil
		}
	}
	return nil, errors.New("SQL Server LocalDB 命名管道驱动不可用")
}

func localDBPipe(instance string) (string, error) {
	root, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\Microsoft SQL Server Local DB\Installed Versions`, registry.READ)
	if err != nil {
		return "", errors.New("未找到 SQL Server Express LocalDB，请在运行后端的 Windows 上安装")
	}
	defer root.Close()
	names, err := root.ReadSubKeyNames(-1)
	if err != nil {
		return "", err
	}
	var latest string
	var latestMajor, latestMinor int
	for _, name := range names {
		majorText, minorText, hasMinor := strings.Cut(name, ".")
		if !hasMinor {
			minorText = "0"
		}
		major, majorErr := strconv.Atoi(majorText)
		minor, minorErr := strconv.Atoi(minorText)
		if majorErr == nil && minorErr == nil && (major > latestMajor || (major == latestMajor && minor > latestMinor)) {
			latest, latestMajor, latestMinor = name, major, minor
		}
	}
	if latest == "" {
		return "", errors.New("未找到 SQL Server Express LocalDB，请在运行后端的 Windows 上安装")
	}
	version, err := registry.OpenKey(root, latest, registry.QUERY_VALUE)
	if err != nil {
		return "", err
	}
	dllPath, _, err := version.GetStringValue("InstanceAPIPath")
	version.Close()
	if err != nil {
		return "", err
	}
	if !filepath.IsAbs(dllPath) || !strings.EqualFold(filepath.Base(dllPath), "SqlUserInstance.dll") {
		return "", errors.New("SQL Server LocalDB API 安装路径无效")
	}
	dll, err := windows.LoadDLL(dllPath)
	if err != nil {
		return "", fmt.Errorf("SQL Server LocalDB: %w", err)
	}
	defer dll.Release()
	start, err := dll.FindProc("LocalDBStartInstance")
	if err != nil {
		return "", fmt.Errorf("SQL Server LocalDB: %w", err)
	}
	name, err := windows.UTF16PtrFromString(instance)
	if err != nil {
		return "", err
	}
	var buffer [512]uint16
	length := uint32(len(buffer))
	status, _, _ := start.Call(uintptr(unsafe.Pointer(name)), 0, uintptr(unsafe.Pointer(&buffer[0])), uintptr(unsafe.Pointer(&length)))
	if int32(status) < 0 {
		return "", fmt.Errorf("SQL Server LocalDB: %q (0x%08X)", instance, uint32(status))
	}
	address := windows.UTF16ToString(buffer[:])
	address = strings.TrimPrefix(address, "np:")
	pipe, ok := strings.CutPrefix(address, `\\.\pipe\`)
	if !ok || !strings.HasPrefix(strings.ToUpper(pipe), "LOCALDB#") || !strings.HasSuffix(strings.ToLower(pipe), `\tsql\query`) {
		return "", errors.New("SQL Server LocalDB 未返回有效的本地命名管道")
	}
	return pipe, nil
}
