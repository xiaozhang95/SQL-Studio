package database

import (
	"context"
	"errors"

	"sql-studio-backend/internal/model"
)

type procedureReader interface {
	Procedures(context.Context, model.Connection, string) ([]model.Procedure, error)
	Procedure(context.Context, model.Connection, string, string) (model.ProcedureDefinition, error)
}

func (c *Client) procedureReader(connection model.Connection) (procedureReader, error) {
	engine, err := c.engine(connection)
	if err != nil {
		return nil, err
	}
	if reader, ok := engine.(procedureReader); ok {
		return reader, nil
	}
	return nil, errors.New("该引擎暂不支持浏览存储过程")
}

func (c *Client) Procedures(ctx context.Context, connection model.Connection, database string) ([]model.Procedure, error) {
	reader, err := c.procedureReader(connection)
	if err != nil {
		return nil, err
	}
	return reader.Procedures(ctx, connection, database)
}

func (c *Client) Procedure(ctx context.Context, connection model.Connection, database, name string) (model.ProcedureDefinition, error) {
	reader, err := c.procedureReader(connection)
	if err != nil {
		return model.ProcedureDefinition{}, err
	}
	return reader.Procedure(ctx, connection, database, name)
}
