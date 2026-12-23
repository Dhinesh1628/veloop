import { useState } from 'react';
import { Plus } from 'lucide-react';
import styles from './Faq.module.css';

function Faq({ faqs }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faq" className={`section ${styles.faq}`}>
      <div className="container split">
        <div>
          <h2 className="section-heading">Questions, answered</h2>
          <p className="section-text">Common questions about giveaways.</p>
        </div>

        <div className={styles.list}>
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={faq.question} className={styles.item}>
                <button
                  type="button"
                  id={`faq-q-${index}`}
                  className={styles.question}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-a-${index}`}
                >
                  {faq.question}
                  <Plus size={20} aria-hidden="true" />
                </button>
                <div id={`faq-a-${index}`} role="region" aria-labelledby={`faq-q-${index}`} className={styles.panel}>
                  <div>
                    <p className={styles.answer}>{faq.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default Faq;
