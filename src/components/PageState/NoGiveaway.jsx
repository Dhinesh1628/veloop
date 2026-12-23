import Countdown from '../Countdown/Countdown';
import NotifyButton from '../NotifyButton/NotifyButton';

export default function NoGiveaway({ nextStart, onStart }) {
  return (
    <main className="container section text-center">
      <h1>No giveaway is running right now</h1>
      <p className="text-muted">The next giveaway is being prepared.</p>
      {nextStart && (
        <div className="d-flex flex-column align-items-center gap-2 mb-3">
          <span>Next giveaway starts in</span>
          <Countdown endDate={nextStart} onEnd={onStart} />
        </div>
      )}
      <div className="d-inline-block">
        <NotifyButton />
      </div>
    </main>
  );
}
