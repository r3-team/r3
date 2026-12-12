package cluster

import (
	"context"
	"fmt"
	"r3/bruteforce"
	"r3/cache"
	"r3/cache/cache_dbSync"
	"r3/cache/cache_geo"
	"r3/cache/cache_mail"
	"r3/config"
	"r3/db"
	"r3/log"
	"r3/tools"
	"r3/types"
	"r3/types/constants"
	"runtime"

	"github.com/gofrs/uuid/v5"
	"github.com/jackc/pgx/v5"
)

// check in cluster node to shared database
// update statistics and check for missing master while we´re at it
func CheckInNode() error {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	if _, err := db.Pool.Exec(context.Background(), `
		UPDATE instance_cluster.node
		SET date_check_in = $1, hostname = $2, stat_memory = $3
		WHERE id = $4
	`, tools.GetTimeUnix(), config.GetHostname(), (m.Sys / 1024 / 1024), cache.GetNodeId()); err != nil {
		return err
	}

	// check whether current cluster master is doing its job
	var masterLastCheckIn int64
	if err := db.Pool.QueryRow(context.Background(), `
		SELECT date_check_in
		FROM instance_cluster.node
		WHERE cluster_master
	`).Scan(&masterLastCheckIn); err != nil && err != pgx.ErrNoRows {
		return err
	}

	if tools.GetTimeUnix() > masterLastCheckIn+(int64(config.GetUint64("clusterNodeMissingAfter"))) {
		log.Info(log.ContextCluster, "node has recognized an absent master, requesting role for itself")

		// cluster master missing, request cluster master role for this node
		if _, err := db.Pool.Exec(context.Background(), `
			SELECT instance_cluster.master_role_request($1)
		`, cache.GetNodeId()); err != nil {
			return err
		}
	}
	return nil
}

// events relevant to all cluster nodes
func ClientEventsChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, address string, loginId int64) error {
	target := types.ClusterEventTarget{Address: address, Device: constants.WebsocketClientDeviceFatClient, LoginId: loginId}

	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentClientEventsChanged, nil, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{
		Content: constants.ClusterEventContentClientEventsChanged,
		Payload: nil,
		Target:  target,
	}
	return nil
}
func CollectionsUpdated(updates []types.ClusterEventCollectionUpdated) {

	// if triggers are badly designed or bulk updates executed, many identical collection updates can be triggered at once
	collectionIdMapGlobal := make(map[uuid.UUID]bool)
	collectionIdMapLogins := make(map[uuid.UUID]map[int64]bool)

	// first, go through global collection updates (for all logins)
	for _, upd := range updates {
		if len(upd.LoginIds) != 0 {
			continue
		}
		if _, exists := collectionIdMapGlobal[upd.CollectionId]; !exists {
			collectionIdMapGlobal[upd.CollectionId] = true

			WebsocketClientEvents <- types.ClusterEvent{
				Content: constants.ClusterEventContentCollectionUpdated,
				Payload: upd.CollectionId,
				Target:  types.ClusterEventTarget{Device: constants.WebsocketClientDeviceBrowser},
			}
		}
	}

	// go through collection updates for specific logins
	for _, upd := range updates {
		if len(upd.LoginIds) == 0 {
			continue
		}

		// no need to update for specific logins, if global update already exists
		if _, exists := collectionIdMapGlobal[upd.CollectionId]; exists {
			continue
		}

		// update for specific logins, if not done already
		if _, exists := collectionIdMapLogins[upd.CollectionId]; !exists {
			collectionIdMapLogins[upd.CollectionId] = make(map[int64]bool)
		}

		for _, loginId := range upd.LoginIds {
			if _, exists := collectionIdMapLogins[upd.CollectionId][loginId]; !exists {
				collectionIdMapLogins[upd.CollectionId][loginId] = true

				WebsocketClientEvents <- types.ClusterEvent{
					Content: constants.ClusterEventContentCollectionUpdated,
					Payload: upd.CollectionId,
					Target:  types.ClusterEventTarget{Device: constants.WebsocketClientDeviceBrowser, LoginId: loginId},
				}
			}
		}
	}
}
func ConfigChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, loadConfigFromDb bool, productionModeChange bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentConfigChanged, productionModeChange, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}

	// load all config settings from the database
	if loadConfigFromDb {
		config.LoadFromDb_tx(ctx, tx)
	}

	// inform clients about changed config
	if productionModeChange {
		WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentKickNonAdmin}
	}
	WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentConfigChanged}

	// apply config to other areas
	bruteforce.SetConfig()
	config.ActivateLicense()
	config.SetLogLevels()
	return nil
}
func DbSyncChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentDbSyncChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache_dbSync.Load_tx(ctx, tx)
}
func FilesCopied_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, address string, loginId int64,
	attributeId uuid.UUID, fileIds []uuid.UUID, recordId int64) error {

	target := types.ClusterEventTarget{Address: address, Device: constants.WebsocketClientDeviceBrowser, LoginId: loginId}
	payload := types.ClusterEventFilesCopied{
		AttributeId: attributeId,
		FileIds:     fileIds,
		RecordId:    recordId,
	}

	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentFilesCopied, payload, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{
		Content: constants.ClusterEventContentFilesCopied,
		Payload: payload,
		Target:  target,
	}
	return nil
}
func FileRequested_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, address string, loginId int64, attributeId uuid.UUID,
	fileId uuid.UUID, fileHash string, fileName string, chooseApp bool) error {

	target := types.ClusterEventTarget{Address: address, Device: constants.WebsocketClientDeviceFatClient, LoginId: loginId}
	payload := types.ClusterEventFileRequested{
		AttributeId: attributeId,
		ChooseApp:   chooseApp,
		FileId:      fileId,
		FileHash:    fileHash,
		FileName:    fileName,
	}

	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentFileRequested, payload, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{
		Content: constants.ClusterEventContentFileRequested,
		Payload: payload,
		Target:  target,
	}
	return nil
}
func GeoLayersBaseChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentGeoLayersBaseChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache_geo.Load_tx(ctx, tx)
}
func JsFunctionCalled_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, address string,
	loginId int64, moduleId uuid.UUID, jsFunctionId uuid.UUID, arguments []interface{}) error {

	target := types.ClusterEventTarget{Address: address, Device: constants.WebsocketClientDeviceBrowser, LoginId: loginId, PwaModuleIdPreferred: moduleId}
	payload := types.ClusterEventJsFunctionCalled{
		ModuleId:     moduleId,
		JsFunctionId: jsFunctionId,
		Arguments:    arguments,
	}

	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentJsFunctionCalled, payload, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{
		Content: constants.ClusterEventContentJsFunctionCalled,
		Payload: payload,
		Target:  target,
	}
	return nil
}
func KeystrokesRequested_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, address string, loginId int64, keystrokes string) error {
	target := types.ClusterEventTarget{Address: address, Device: constants.WebsocketClientDeviceFatClient, LoginId: loginId}
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentKeystrokesRequested, keystrokes, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{
		Content: constants.ClusterEventContentKeystrokesRequested,
		Payload: keystrokes,
		Target:  target,
	}
	return nil
}
func LdapsChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentLdapsChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache.LoadLdapMap_tx(ctx, tx)
}
func LoginDisabled_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, loginId int64) error {
	target := types.ClusterEventTarget{LoginId: loginId}
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentLoginDisabled, nil, target); err != nil {
			return err
		}
	}
	WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentKick, Target: target}
	return nil
}
func LoginReauthorized_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, loginId int64) error {
	target := types.ClusterEventTarget{LoginId: loginId}
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentLoginReauthorized, nil, target); err != nil {
			return err
		}
	}

	// renew access cache
	if err := cache.RenewAccessById_tx(ctx, tx, loginId); err != nil {
		return err
	}

	// inform client to retrieve new access cache
	WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentRenew, Target: target}
	return nil
}
func LoginReauthorizedAll_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentLoginReauthorizedAll, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}

	// renew access cache for all logins
	if err := cache.RenewAccessAll_tx(ctx, tx); err != nil {
		return err
	}

	// inform clients to retrieve new access cache
	WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentRenew}
	return nil
}
func MailAccountsChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentMailAccountsChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache_mail.LoadAccountMap_tx(ctx, tx)
}
func MailTemplatesChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentMailTemplatesChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache_mail.LoadTemplateMap_tx(ctx, tx)
}
func MasterAssigned(state bool) error {
	log.Info(log.ContextCluster, fmt.Sprintf("node has changed its master state to '%v'", state))
	cache.SetIsClusterMaster(state)

	if state {
		// reload DB sync cache to update job run dates
		if err := cache_dbSync.Load(); err != nil {
			log.Error(log.ContextCluster, "node failed to reload DB sync cache during cluster master assignment", err)
		}
	}

	// reload scheduler, most events are only executed by the cluster master
	SchedulerRestart <- true
	return nil
}
func OauthClientsChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentOauthClients, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache.LoadOauthClientMap_tx(ctx, tx)
}
func ReposChanged(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentReposChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}
	return cache.LoadRepos_tx(ctx, tx)
}
func SchemaChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool, moduleIds []uuid.UUID) error {
	target := types.ClusterEventTarget{Device: constants.WebsocketClientDeviceBrowser}

	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentSchemaChanged, moduleIds, target); err != nil {
			return err
		}
	}

	// inform all clients about schema reloading
	WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentSchemaLoading, Target: target}

	// inform all clients about schema loading being finished, regardless of success or error
	defer func() {
		WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentSchemaLoaded, Target: target}
	}()

	if len(moduleIds) != 0 {
		// modules were changed, update schema & access cache
		if err := cache.UpdateSchema_tx(ctx, tx, moduleIds, false); err != nil {
			return err
		}
		if err := cache.RenewAccessAll_tx(ctx, tx); err != nil {
			return err
		}

		// inform clients to retrieve new access cache
		WebsocketClientEvents <- types.ClusterEvent{Content: constants.ClusterEventContentRenew}
	} else {
		// no module IDs are given if modules were deleted, module options were changed, or custom captions were updated
		if err := cache.LoadModuleIdMapMeta_tx(ctx, tx); err != nil {
			return err
		}
		if err := cache.LoadCaptionMapCustom_tx(ctx, tx); err != nil {
			return err
		}
	}

	// reload scheduler as module schedules could have changed (modules changed or deleted)
	SchedulerRestart <- true
	return nil
}
func TasksChanged_tx(ctx context.Context, tx pgx.Tx, updateNodes bool) error {
	if updateNodes {
		if err := createEventsForOtherNodes_tx(ctx, tx, constants.ClusterEventContentTasksChanged, nil, types.ClusterEventTarget{}); err != nil {
			return err
		}
	}

	// reload scheduler as tasks have changed
	SchedulerRestart <- true
	return nil
}
