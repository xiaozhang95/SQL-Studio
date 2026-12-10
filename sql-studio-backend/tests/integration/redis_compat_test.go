package integration_test

import (
	"context"
	"crypto/rand"
	"os"
	"strconv"
	"testing"
	"time"

	"sql-studio-backend/internal/model"
	"sql-studio-backend/internal/redis"
)

func TestRedisCompatibilityIntegration(t *testing.T) {
	portText := os.Getenv("SQLDESK_REDIS_COMPAT_PORT")
	if portText == "" {
		t.Skip("set SQLDESK_REDIS_COMPAT_PORT to run")
	}
	port, err := strconv.Atoi(portText)
	if err != nil || port < 1 || port > 65535 {
		t.Fatal("invalid SQLDESK_REDIS_COMPAT_PORT")
	}
	connection := model.Connection{ID: "redis-compat", Type: model.TypeRedis, Host: "127.0.0.1", Port: port, Username: "default", Password: os.Getenv("SQLDESK_REDIS_COMPAT_PASSWORD"), Database: "1"}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	client := redis.NewClient()
	version, err := client.Test(ctx, connection)
	if err != nil {
		t.Fatal(err)
	}
	t.Log(version)
	databases, err := client.Databases(ctx, connection)
	if err != nil || len(databases) < 2 {
		t.Fatalf("logical databases: %v %v", databases, err)
	}
	if _, err := client.Monitor(ctx, connection, "1"); err != nil {
		t.Fatal(err)
	}
	key := "sql-studio:compat:" + rand.Text()
	copyKey := key + ":copy"
	before, after := "original", "modified"
	ttl := int64(90)
	change := func(key string, operation model.RedisKeyChange) {
		t.Helper()
		if err := client.ChangeKey(ctx, connection, 1, key, operation); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() {
		cleanup, stop := context.WithTimeout(context.Background(), 4*time.Second)
		defer stop()
		for _, name := range []string{key, copyKey} {
			_ = client.ChangeKey(cleanup, connection, 1, name, model.RedisKeyChange{Action: "delete"})
		}
	})
	change("", model.RedisKeyChange{Action: "create", Target: &key, Value: &before, TTL: &ttl})
	change(key, model.RedisKeyChange{Action: "value", Value: &after, Before: &before})
	change(key, model.RedisKeyChange{Action: "copy", Target: &copyKey})
	if err := client.ChangeKey(ctx, connection, 1, key, model.RedisKeyChange{Action: "copy", Target: &copyKey}); err == nil {
		t.Fatal("copy overwrote existing key")
	}
	for _, name := range []string{key, copyKey} {
		detail, err := client.Key(ctx, connection, 1, name)
		if err != nil || detail.Preview != after || detail.TTLMillis <= 0 || detail.TTLMillis > ttl*1000 {
			t.Fatalf("key %s: %+v %v", name, detail, err)
		}
	}
}
