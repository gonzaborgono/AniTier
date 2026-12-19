export default function NotificationCount({ count }) {
  return count > 0 ? <span className="notification-count" aria-label={`${count} pending friend requests`}>{count}</span> : null;
}
