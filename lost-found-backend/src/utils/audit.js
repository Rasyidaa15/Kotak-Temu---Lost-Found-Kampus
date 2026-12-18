export async function audit(db, { actorId, action, targetType, targetId = null, oldValue = null, newValue = null }) {
  await db.execute(
    'INSERT INTO admin_audit_logs(actor_id,action,target_type,target_id,old_value,new_value) VALUES(?,?,?,?,?,?)',
    [actorId, action, targetType, targetId, oldValue && JSON.stringify(oldValue), newValue && JSON.stringify(newValue)]
  );
}
