package sqlite

import (
	"context"
	"errors"
	"os/exec"
	"runtime"
	"strings"
	"unicode/utf8"
)

// PickFile 只接收系统选择器返回的路径，不把请求参数传给系统程序。
// 用户取消返回空路径。系统错误由调用方映射为不包含本地详情的提示。
func PickFile(ctx context.Context) (string, error) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.CommandContext(ctx, "/usr/bin/osascript", "-e", `try
    activate
    return POSIX path of (choose file with prompt "SQL Studio · SQLite")
on error number -128
    return ""
end try`)
	case "windows":
		cmd = exec.CommandContext(ctx, "powershell.exe", "-NoProfile", "-NonInteractive", "-STA", "-Command", `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$picker = [System.Windows.Forms.OpenFileDialog]::new()
$picker.Title = 'SQL Studio - SQLite'
$picker.Filter = 'SQLite|*.sqlite;*.sqlite3;*.db;*.db3|*.*|*.*'
if ($picker.ShowDialog() -eq 'OK') { [Console]::Write($picker.FileName) }`)
	case "linux":
		if _, err := exec.LookPath("zenity"); err == nil {
			cmd = exec.CommandContext(ctx, "zenity", "--file-selection", "--title=SQL Studio · SQLite")
		} else {
			cmd = exec.CommandContext(ctx, "kdialog", "--title", "SQL Studio · SQLite", "--getopenfilename")
		}
	default:
		return "", errors.New("unsupported file picker")
	}
	output, err := cmd.Output()
	if err != nil {
		var exit *exec.ExitError
		if runtime.GOOS == "linux" && errors.As(err, &exit) && exit.ExitCode() == 1 && len(exit.Stderr) == 0 {
			return "", nil
		}
		return "", err
	}
	if !utf8.Valid(output) {
		return "", errors.New("invalid file path encoding")
	}
	return strings.TrimSuffix(string(output), "\n"), nil
}
