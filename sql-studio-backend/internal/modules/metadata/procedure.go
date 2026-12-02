package metadata

import (
	"context"
	"errors"

	"sql-studio-backend/internal/model"
)

type procedureReader interface {
	Procedures(context.Context, model.Connection, string) ([]model.Procedure, error)
	Procedure(context.Context, model.Connection, string, string) (model.ProcedureDefinition, error)
}

func (s *Service) procedureScope(id, database string) (model.Connection, procedureReader, error) {
	if database == "" {
		return model.Connection{}, nil, errors.New("必须指定数据库")
	}
	connection, err := s.connections.Get(id)
	if err != nil {
		return connection, nil, err
	}
	reader, ok := s.database.(procedureReader)
	if !ok {
		return connection, nil, errors.New("该引擎暂不支持浏览存储过程")
	}
	return connection, reader, nil
}

func (s *Service) Procedures(ctx context.Context, id, database string) ([]model.Procedure, error) {
	connection, reader, err := s.procedureScope(id, database)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, metadataTimeout)
	defer cancel()
	return reader.Procedures(ctx, connection, database)
}

func (s *Service) Procedure(ctx context.Context, id, database, name string) (model.ProcedureDefinition, error) {
	if name == "" {
		return model.ProcedureDefinition{}, errors.New("必须指定存储过程")
	}
	connection, reader, err := s.procedureScope(id, database)
	if err != nil {
		return model.ProcedureDefinition{}, err
	}
	ctx, cancel := context.WithTimeout(ctx, metadataTimeout)
	defer cancel()
	return reader.Procedure(ctx, connection, database, name)
}
