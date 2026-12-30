package db

import (
	"context"
	"crypto/tls"
	"fmt"
	"net/url"
	"r3/tools"
	"r3/types"
	"strconv"
	"time"

	pgxuuid "github.com/jackc/pgx-gofrs-uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	Pool *pgxpool.Pool

	// default context timeouts
	CtxDefTimeoutDbSync       = 60 * time.Second  // DB sync operations
	CtxDefTimeoutDbTask       = 300 * time.Second // heavy DB operations (init/upgrade/relation retention cleanup)
	CtxDefTimeoutDocGenerate  = 20 * time.Second  // document generations
	CtxDefTimeoutDocPreview   = 20 * time.Second  // document previews
	CtxDefTimeoutLogWrite     = 30 * time.Second  // writing to database log
	CtxDefTimeoutPgFunc       = 240 * time.Second // executing plsql functions, to be replaced by config option
	CtxDefTimeoutShutdown     = 10 * time.Second  // shutting down system
	CtxDefTimeoutSysTask      = 30 * time.Second  // executing system tasks
	CtxDefTimeoutSysTaskShort = 5 * time.Second   // executing system tasks that should not take long
	CtxDefTimeoutSysStart     = 300 * time.Second // executing system startup tasks
	CtxDefTimeoutTransfer     = 600 * time.Second // executing module transfers, to be replaced by config option
)

// attempts to open a database connection
// repeat attempts until successful or predefined time limit is reached
func OpenWait(timeoutSeconds int64, config types.FileTypeDb) error {

	started := tools.GetTimeUnix()
	var err error

	for tools.GetTimeUnix()-started < timeoutSeconds {
		err = Open(config)
		if err == nil {
			return nil
		}
		time.Sleep(time.Millisecond * 500)
	}
	Pool = nil
	return fmt.Errorf("timeout reached, last error: %s", err)
}

func Open(config types.FileTypeDb) error {

	sslMode := "disable"
	if config.Ssl {
		sslMode = "require"
	}

	// connect_timeout specifies how long new connections wait for DB to respond
	// it has no influence on initial DB connection
	conString := fmt.Sprintf("postgres://%s:%s@%s:%d/%s?sslmode=%s&connect_timeout=5",
		config.User, url.QueryEscape(config.Pass), config.Host, config.Port, config.Name, sslMode)

	poolConfig, err := pgxpool.ParseConfig(conString)
	if err != nil {
		return err
	}
	if config.ConnsMax != 0 {
		poolConfig.MaxConns = config.ConnsMax
	}
	if config.ConnsMin != 0 {
		poolConfig.MinConns = config.ConnsMin
	}
	if config.Ssl {
		poolConfig.ConnConfig.TLSConfig = &tls.Config{
			InsecureSkipVerify: config.SslSkipVerify,
			ServerName:         config.Host,
		}
	}

	poolConfig.AfterConnect = func(ctx context.Context, con *pgx.Conn) error {
		pgxuuid.Register(con.TypeMap())
		return err
	}

	Pool, err = pgxpool.NewWithConfig(context.Background(), poolConfig)
	if err != nil {
		return err
	}
	return Pool.Ping(context.Background())
}

// returns whether the PostGIS extension can be checked for its version
// if yes, we assume PostGIS is properly installed and findable via search path
func GetGeoEnabled(ctx context.Context) bool {
	var version string
	return Pool.QueryRow(ctx, `SELECT PostGIS_Version()`).Scan(&version) == nil
}

// session config parameters are used by system functions, such as instance.get_login_id()
func SetSessionConfig_tx(ctx context.Context, tx pgx.Tx, loginId int64) error {
	_, err := tx.Exec(ctx, `SELECT SET_CONFIG('r3.login_id',$1,TRUE)`, strconv.FormatInt(loginId, 10))
	return err
}

func Close() {
	Pool.Close()
}
