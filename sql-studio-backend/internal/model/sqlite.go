package model

import (
	"path/filepath"
	"strings"
)

// ValidSQLiteFilePath accepts an absolute local filename, never a SQLite URI.
func ValidSQLiteFilePath(path string) bool {
	if !filepath.IsAbs(path) || strings.ContainsRune(path, 0) || strings.HasPrefix(filepath.ToSlash(path), "//") {
		return false
	}
	volume := filepath.VolumeName(path)
	return volume == "" || !strings.Contains(path[len(volume):], ":")
}
