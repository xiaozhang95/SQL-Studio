package connection

import (
	"errors"
	"os"
	"slices"
	"sort"
	"strings"
	"unicode"

	"sql-studio-backend/internal/model"
)

func allGroups(items []model.Connection, groups []string) []string {
	seen := map[string]bool{model.NormalizeConnectionGroup(""): true}
	for _, group := range groups {
		seen[model.NormalizeConnectionGroup(group)] = true
	}
	for _, item := range items {
		seen[model.NormalizeConnectionGroup(item.Group)] = true
	}
	result := []string{model.NormalizeConnectionGroup("")}
	delete(seen, result[0])
	rest := make([]string, 0, len(seen))
	for group := range seen {
		rest = append(rest, group)
	}
	sort.Strings(rest)
	return append(result, rest...)
}

func groupName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsFunc(name, unicode.IsControl) {
		return "", errors.New("请输入有效的分组名称")
	}
	return name, nil
}

func containsGroup(groups []string, name string) bool {
	for _, group := range groups {
		if group == name {
			return true
		}
	}
	return false
}

// Groups 包括默认分组、空分组及所有连接的归属，返回独立切片。
func (s *Store) Groups() []string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return allGroups(s.items, s.groups)
}

func (s *Store) CreateGroup(name string) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	name, err := groupName(name)
	if err != nil {
		return nil, err
	}
	groups := allGroups(s.items, s.groups)
	if containsGroup(groups, name) {
		return nil, errors.New("分组名称已存在")
	}
	if err = s.persistGroups(s.items, append(groups, name)); err != nil {
		return nil, err
	}
	return allGroups(s.items, s.groups), nil
}

// RenameGroup 在同一次原子替换中重命名分组及其连接，保留密码密文和连接 ID。
func (s *Store) RenameGroup(name, newName string) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	name, err := groupName(name)
	if err != nil {
		return nil, err
	}
	newName, err = groupName(newName)
	if err != nil {
		return nil, err
	}
	groups := allGroups(s.items, s.groups)
	if name == model.NormalizeConnectionGroup("") {
		return nil, errors.New("默认分组不能重命名")
	}
	if !containsGroup(groups, name) {
		return nil, os.ErrNotExist
	}
	if name == newName {
		return groups, nil
	}
	if containsGroup(groups, newName) {
		return nil, errors.New("分组名称已存在")
	}
	for i := range groups {
		if groups[i] == name {
			groups[i] = newName
		}
	}
	items := append([]model.Connection{}, s.items...)
	for i := range items {
		if model.NormalizeConnectionGroup(items[i].Group) == name {
			items[i].Group = newName
		}
	}
	if err = s.persistGroups(items, groups); err != nil {
		return nil, err
	}
	return allGroups(s.items, s.groups), nil
}

func (s *Store) MoveGroup(id, group string) (model.Connection, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	group, err := groupName(group)
	if err != nil {
		return model.Connection{}, err
	}
	if !containsGroup(allGroups(s.items, s.groups), group) {
		return model.Connection{}, errors.New("目标分组不存在")
	}
	items := append([]model.Connection{}, s.items...)
	for i := range items {
		if items[i].ID != id {
			continue
		}
		items[i].Group = group
		if err = s.persist(items); err != nil {
			return model.Connection{}, err
		}
		return publicConnection(items[i]), nil
	}
	return model.Connection{}, os.ErrNotExist
}

// SetPosition changes the membership and order together in the existing connections array.
func (s *Store) SetPosition(id string, position model.ConnectionPosition) ([]model.Connection, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	group, err := groupName(position.Group)
	if err != nil {
		return nil, err
	}
	if !containsGroup(allGroups(s.items, s.groups), group) {
		return nil, errors.New("目标分组不存在")
	}
	if position.RelativeTo == id || (position.RelativeTo == "" && position.Position != "") ||
		(position.RelativeTo != "" && position.Position != "before" && position.Position != "after") {
		return nil, errors.New("无效的连接放置位置")
	}
	from := slices.IndexFunc(s.items, func(item model.Connection) bool { return item.ID == id && model.SupportedDatabaseType(item.Type) })
	if from == -1 {
		return nil, os.ErrNotExist
	}
	moved := s.items[from]
	items := slices.Delete(slices.Clone(s.items), from, from+1)
	insert := len(items)
	if position.RelativeTo != "" {
		insert = slices.IndexFunc(items, func(item model.Connection) bool {
			return item.ID == position.RelativeTo && model.NormalizeConnectionGroup(item.Group) == group && model.SupportedDatabaseType(item.Type)
		})
		if insert == -1 {
			return nil, errors.New("目标连接已变更，请重试")
		}
		if position.Position == "after" {
			insert++
		}
	} else {
		for index := len(items) - 1; index >= 0; index-- {
			if model.NormalizeConnectionGroup(items[index].Group) == group {
				insert = index + 1
				break
			}
		}
	}
	if from == insert && moved.Group == group {
		return publicConnections(s.items), nil
	}
	moved.Group = group
	items = slices.Insert(items, insert, moved)
	if err = s.persist(items); err != nil {
		return nil, err
	}
	return publicConnections(items), nil
}

// DeleteGroup removes the folder and moves its members to the default group atomically.
// Connection IDs, credential ciphertext and every other connection field stay unchanged.
func (s *Store) DeleteGroup(name string) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	name, err := groupName(name)
	if err != nil {
		return nil, err
	}
	if name == model.DefaultConnectionGroup {
		return nil, errors.New("默认分组不能删除")
	}
	groups := allGroups(s.items, s.groups)
	if !containsGroup(groups, name) {
		return nil, os.ErrNotExist
	}
	remaining := make([]string, 0, len(groups)-1)
	for _, group := range groups {
		if group != name {
			remaining = append(remaining, group)
		}
	}
	items := append([]model.Connection{}, s.items...)
	for i := range items {
		if model.NormalizeConnectionGroup(items[i].Group) == name {
			items[i].Group = model.DefaultConnectionGroup
		}
	}
	if err = s.persistGroups(items, remaining); err != nil {
		return nil, err
	}
	return allGroups(s.items, s.groups), nil
}
