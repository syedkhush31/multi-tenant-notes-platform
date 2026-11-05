// Friendly empty state: a simple line icon, one helpful sentence, optional action.
export default function EmptyState({ icon: Icon, children, action }) {
  return (
    <div className="empty">
      {Icon && <Icon className="empty-icon" aria-hidden="true" />}
      <p>{children}</p>
      {action}
    </div>
  );
}
