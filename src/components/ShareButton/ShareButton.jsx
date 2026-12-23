import { useState } from 'react';
import { Share2 } from 'lucide-react';

// Uses the phone's share sheet where there is one, otherwise copies the link.
function ShareButton({ title }) {
  const [message, setMessage] = useState('');

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage('Link copied');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') setMessage('Copy the link from the address bar');
    }
  }

  return (
    <div className="d-flex align-items-center gap-2 mb-3">
      <button type="button" className="btn btn-outline-green btn-sm" onClick={share}>
        <Share2 size={15} aria-hidden="true" /> Share
      </button>
      <small className="text-muted" role="status">{message}</small>
    </div>
  );
}

export default ShareButton;
