# SQLAlchemy

This is a compact quick reference for the configuration generated in this project.

SQLAlchemy provides the database toolkit and dialect layer. A driver for the
selected database must still be installed separately.

## Minimal SQLite example

```python
from sqlalchemy import create_engine, text

engine = create_engine("sqlite:///example.db")

with engine.begin() as connection:
    connection.execute(text("CREATE TABLE IF NOT EXISTS demo (value INTEGER)"))
    connection.execute(
        text("INSERT INTO demo (value) VALUES (:value)"), {"value": 1}
    )

with engine.connect() as connection:
    rows = connection.execute(text("SELECT value FROM demo")).all()
    print(rows)
```

## Add a database-specific Python driver

```bash
{{addPyodbc}}
{{addPsycopg}}
{{addPymysql}}
```

Typical SQLAlchemy URL prefixes include `mssql+pyodbc://`,
`postgresql+psycopg://`, `mysql+pymysql://` and `sqlite:///`.
Do not commit credentials; load connection settings from environment variables
or another secrets mechanism.
