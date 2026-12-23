import PasswordForm from '../../components/PasswordForm/PasswordForm';
import { Loaded, Notice, PageHead, Panel, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Settings() {
  const state = useAdmin('/settings');
  const action = useAction(state.reload);
  return (
    <>
      <PageHead title="Settings" text="Platform controls." />
      <Notice notice={action.notice} />
      <Loaded state={state}>
        {({ joinsPaused }) => (
          <Panel title="Entries">
            <p>{joinsPaused ? 'Entries are paused. Customers cannot join any giveaway.' : 'Entries are open.'}</p>
            <button
              type="button"
              className={joinsPaused ? styles.primary : styles.btn}
              disabled={action.busy}
              onClick={() => window.confirm(joinsPaused ? 'Open entries again?' : 'Pause all new entries?') && action.run('/settings', 'PATCH', { joinsPaused: !joinsPaused })}
            >
              {joinsPaused ? 'Resume entries' : 'Pause entries'}
            </button>
          </Panel>
        )}
      </Loaded>
      <Panel title="Your password">
        <PasswordForm inputClass="form-control" buttonClass={styles.primary} formClass={styles.password} />
      </Panel>
      <Panel title="Fixed platform rules">
        <dl className={styles.details}>
          <dt>Entries</dt><dd>One per customer per giveaway</dd>
          <dt>Claim window</dt><dd>7 days after a giveaway ends</dd>
          <dt>Risk bands</dt><dd>Low 0-29, medium 30-59, high 60-79, critical 80-100 (critical is blocked)</dd>
        </dl>
      </Panel>
    </>
  );
}

export default Settings;
