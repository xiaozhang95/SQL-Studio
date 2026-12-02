package model

type Procedure struct {
	Name    string `json:"name"`
	Comment string `json:"comment"`
}

type ProcedureParameter struct {
	Position int    `json:"position"`
	Name     string `json:"name"`
	Mode     string `json:"mode"`
	Type     string `json:"type"`
}

type ProcedureDefinition struct {
	Procedure
	Parameters []ProcedureParameter `json:"parameters"`
	DDL        string               `json:"ddl"`
}
