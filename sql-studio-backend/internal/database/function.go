package database

import (
	"context"
	"errors"

	"sql-studio-backend/internal/model"
)

type functionReader interface {
	Functions(context.Context, model.Connection, string, string) ([]model.Function, error)
	Function(context.Context, model.Connection, string, string, string) (model.FunctionDefinition, error)
}

func (c *Client) functionReader(connection model.Connection) (functionReader, error) {
	engine, err := c.engine(connection)
	if err != nil {
		return nil, err
	}
	if reader, ok := engine.(functionReader); ok {
		return reader, nil
	}
	return nil, errors.New("该引擎暂不支持浏览函数")
}

func (c *Client) Functions(ctx context.Context, connection model.Connection, database, schema string) ([]model.Function, error) {
	reader, err := c.functionReader(connection)
	if err != nil {
		return nil, err
	}
	return reader.Functions(ctx, connection, database, schema)
}

func (c *Client) Function(ctx context.Context, connection model.Connection, database, schema, functionID string) (model.FunctionDefinition, error) {
	reader, err := c.functionReader(connection)
	if err != nil {
		return model.FunctionDefinition{}, err
	}
	return reader.Function(ctx, connection, database, schema, functionID)
}
