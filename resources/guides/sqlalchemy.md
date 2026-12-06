# SQLAlchemy

SQLAlchemy lets Python execute database queries. A database server and its
driver are separate things. The SQLite example below needs neither an external
server nor an extra driver: SQLite support comes with this Python installation.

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

## Run the SQLite example

Save the example above as src/database_demo.py. Open Terminal > New Terminal
at the root containing pyproject.toml, install dependencies with your manager,
then run:

{{run}} python src/database_demo.py

Expected result on the first run: [(1,)]. It creates example.db in the current
directory. Each additional run inserts another row. Decide whether this local
test database should be ignored by Git before committing.

The driver commands above are alternatives for different database systems,
not a list to install together. Choose only the database you need. A Python
ODBC adapter can also need an operating-system ODBC driver. The creator does
not install database drivers automatically.
If a connection fails, check the URL, driver, server access and authentication.

## Learn more

https://docs.sqlalchemy.org/en/20/tutorial/
