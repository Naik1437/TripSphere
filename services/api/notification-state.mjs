export async function recordNotificationResult(db,outboxId,result){
 return db.query('UPDATE notifications SET state=$2,provider_id=$3 WHERE outbox_id=$1',[outboxId,result.state,result.provider_id]);
}
