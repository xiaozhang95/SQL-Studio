package metadata

import (
	"context"
	"errors"

	"sql-studio-backend/internal/model"
)

type functionReader interface {
	Functions(context.Context, model.Connection, string, string) ([]model.Function, error)
	Function(context.Context, model.Connection, string, string, string) (model.FunctionDefinition, error)
}

func (s *Service) functionScope(id, database string) (model.Connection, functionReader, error) {
	if database == "" {
		return model.Connection{}, nil, errors.New("必须指定数据库")
	}
	connection, err := s.connections.Get(id)
	if err != nil {
		return connection, nil, err
	}
	reader, ok := s.database.(functionReader)
	if !ok {
		return connection, nil, errors.New("该引擎暂不支持浏览函数")
	}
	return connection, reader, nil
}

func (s *Service) Functions(ctx context.Context, id, database, schema string) ([]model.Function, error) {
	connection, reader, err := s.functionScope(id, database)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, metadataTimeout)
	defer cancel()
	return reader.Functions(ctx, connection, database, schema)
}

func (s *Service) Function(ctx context.Context, id, database, schema, functionID string) (model.FunctionDefinition, error) {
	if functionID == "" {
		return model.FunctionDefinition{}, errors.New("必须指定函数")
	}
	connection, reader, err := s.functionScope(id, database)
	if err != nil {
		return model.FunctionDefinition{}, err
	}
	ctx, cancel := context.WithTimeout(ctx, metadataTimeout)
	defer cancel()
	return reader.Function(ctx, connection, database, schema, functionID)
}
