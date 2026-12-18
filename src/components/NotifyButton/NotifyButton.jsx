import { useState } from 'react';

const KEY = 'veloop-notify';

// No email service yet, so the reminder is only remembered on this device and says so.
function NotifyButton() {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) === '1');

  function toggle() {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, '1');
    setOn(!on);
  }

  return (
    <div>
      <button type="button" className={`btn w-100 ${on ? 'btn-outline-green' : 'btn-green'}`} aria-pressed={on} onClick={toggle}>
        {on ? 'Reminder saved ✓' : 'Notify Me'}
      </button>
      {on && <small className="d-block mt-2 text-muted">Saved on this device. Email reminders aren't connected yet.</small>}
    </div>
  );
}

export default NotifyButton;
