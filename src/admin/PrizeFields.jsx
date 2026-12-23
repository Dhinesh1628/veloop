import styles from './Admin.module.css';

export const EMPTY_PRIZE = { name: '', position: '', description: '', image: '', type: 'physical', currency: 'VE', entryFee: 100, winnerCount: 1 };
const IMAGES = ['iphone-15-pro', 'apple-watch', 'airpods-pro', 'amazon-2000', 'amazon-500', 'amazon-20'].map((n) => `/assets/giveaway/${n}.webp`);

// locked: entries exist, so what people paid for cannot change
function PrizeFields({ prize, onChange, locked }) {
  const set = (key, numeric) => (e) => onChange({ ...prize, [key]: numeric ? Number(e.target.value) : e.target.value });
  const input = (label, key, props = {}, numeric = false) => (
    <label className={styles.field}>
      {label}
      <input value={prize[key] ?? ''} onChange={set(key, numeric)} {...props} />
    </label>
  );
  const select = (label, key, options) => (
    <label className={styles.field}>
      {label}
      <select value={prize[key]} onChange={set(key)} disabled={locked}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <div className={styles.form}>
      {input('Prize name', 'name', { required: true, minLength: 2, maxLength: 80 })}
      {input('Position', 'position', { maxLength: 40, placeholder: '1st Prize' })}
      {select('Type', 'type', [['physical', 'Physical'], ['gift_card', 'Gift card'], ['digital', 'Digital']])}
      {select('Currency', 'currency', [['VE', 'VEs'], ['SVE', 'SVEs'], ['TOKEN', 'Tokens']])}
      {input('Entry fee', 'entryFee', { type: 'number', min: 1, max: 1000000, required: true, disabled: locked }, true)}
      {input('Winners', 'winnerCount', { type: 'number', min: 1, max: 1000, required: true, disabled: locked }, true)}
      {input('Image path or https URL', 'image', { required: true, list: 'prize-images', pattern: '(/assets/|https://).+' })}
      <datalist id="prize-images">{IMAGES.map((src) => <option key={src} value={src} />)}</datalist>
      <label className={`${styles.field} ${styles.wide}`}>
        Description
        <textarea rows={2} maxLength={300} value={prize.description || ''} onChange={set('description')} />
      </label>
    </div>
  );
}

export default PrizeFields;
