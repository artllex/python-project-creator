# SQLAlchemy

SQLAlchemy lets Python execute database queries. It supplies the database
toolkit and dialect layer; a driver handles communication with a particular
database. The server stores and processes the data. These are separate roles.

The creator adds SQLAlchemy only. There is no database catalog, driver picker,
server installer or credentials step. Choose the database for your application
and add its driver using your project manager when needed.

## First check with SQLite

SQLite needs no external server or extra driver in this project. Save the
following as src/database_demo.py:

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

engine.dispose()
```

Open Terminal > New Terminal at the root containing pyproject.toml. Install
project packages using your manager guide first, then run:

{{run}} python src/database_demo.py

Expected result on the first run: [(1,)]. It creates example.db in the current
directory; each further run inserts another row. Decide whether this local
test database should be ignored by Git before committing.

## Choose one driver when needed

These are separate examples, not packages to install together. Run only the
one appropriate to your database. The instructions below use your selected
project manager. For Hatch or Conda they describe a configuration edit followed
by synchronization; consult your manager guide for the file format. Declare
application Python requirements in pyproject.toml as well when using Conda.

PostgreSQL, with the psycopg driver and packaged client libraries:

{{addPsycopg}}

MySQL or MariaDB, with the PyMySQL driver:

{{addPymysql}}

Microsoft SQL Server, with the Python ODBC adapter:

{{addPyodbc}}

The last option also needs a suitable operating-system ODBC driver. Installing
pyodbc alone does not install that driver or a SQL Server instance. The creator
does not install system drivers. Follow the database provider's instructions
for your Windows or WSL environment; their installations are independent.

After adding a package, restart an already running notebook kernel before
retrying its import. Use Add Modules to add SQLAlchemy itself; add a specific
driver through your manager. NoSQL services are not implicitly supported by
selecting SQLAlchemy.

## Check that the driver loads

After installing the PostgreSQL example above, create src/check_driver.py:

```python
import psycopg
from sqlalchemy import create_engine

engine = create_engine("postgresql+psycopg://")
print("psycopg:", psycopg.__version__)
print("Driver:", engine.dialect.driver)
engine.dispose()
```

Run: {{run}} python src/check_driver.py

Expected result: a psycopg version and Driver: psycopg. Creating an engine
loads the driver but does not yet connect to a server. ModuleNotFoundError
means the named package is missing from the current environment; verify the
manager/kernel before installing another copy.

## Connect to a real server

You need a running server, database, account and network access. Typical URL
prefixes are postgresql+psycopg://, mysql+pymysql:// and mssql+pyodbc://.
The remaining connection options depend on the database and authentication.
Obtain them from your administrator or provider. Keep secrets outside code,
notebooks, guides and Git; do not print a connection URL containing a password.

A real test opens engine.connect() and executes a query such as SELECT 1.
A successful import or engine creation alone does not establish connectivity.
Connection refused or timeout usually requires checking the server address,
port and network; authentication errors require checking the account and access.
Installing a driver does not create a database server or a cloud account.

Temporary Docker services can be used for local testing when Docker is already
available. They are separate from installing project Python dependencies.

## Learn more

https://docs.sqlalchemy.org/en/20/tutorial/
https://docs.sqlalchemy.org/en/20/dialects/index.html
https://www.psycopg.org/psycopg3/docs/basic/install.html
