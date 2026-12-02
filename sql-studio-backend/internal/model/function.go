package model

// Function identifies a stored function within its database and schema.
type Function struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Signature string `json:"signature"`
}

type FunctionParameter struct {
	ProcedureParameter
	CastType string `json:"castType,omitempty"`
}

type FunctionDefinition struct {
	Function
	ReturnType string              `json:"returnType"`
	Comment    string              `json:"comment"`
	Parameters []FunctionParameter `json:"parameters"`
	DDL        string              `json:"ddl"`
}
