import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Gift, Mail, Award, ArrowRight, Check } from 'lucide-react';
import { useStore } from '../store.jsx';
import { inr } from '../api.js';

const GIFT_TIERS = [2500, 5000, 10000];

export default function Services() {
  const { topic } = useParams();
  const { user, showToast } = useStore();
  const [selectedGift, setSelectedGift] = useState(5000);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [contactMsg, setContactMsg] = useState('');

  if (topic === 'gift-cards') {
    return (
      <div className="page-shell">
        <div className="editorial-header">
          <div>
            <span className="editorial-eyebrow">THE HOX · Atelier Gifting</span>
            <h1 className="editorial-h1">Digital Gift Cards</h1>
          </div>
          <Link to="/collection" className="btn-luxury-outline">
            Browse Pieces <ArrowRight size={14} />
          </Link>
        </div>

        <div className="glass-card" style={{ padding: 28, maxWidth: 680 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--beige)', marginBottom: 14 }}>
            <Gift size={20} />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, letterSpacing: '0.12em' }}>
              INSTANT ATELIER E-CARD
            </span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65, margin: '0 0 20px' }}>
            Send a digital THE HOX Atelier Edition gift voucher redeemable across all seasonal outerwear, denim, hoodies, and accessories.
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
            {GIFT_TIERS.map(amt => (
              <button
                key={amt}
                type="button"
                className={selectedGift === amt ? 'btn-luxury-primary' : 'btn-luxury-outline'}
                onClick={() => setSelectedGift(amt)}
              >
                {inr(amt)}
              </button>
            ))}
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              showToast(`Gift card request (${inr(selectedGift)}) prepared for ${recipientEmail || 'recipient'}`, 'success');
              setRecipientEmail('');
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
          >
            <input
              type="email"
              required
              placeholder="Recipient email address"
              value={recipientEmail}
              onChange={e => setRecipientEmail(e.target.value)}
              style={{ flex: '1 1 240px' }}
            />
            <button type="submit" className="btn-luxury-primary">
              Reserve Gift Card
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (topic === 'membership') {
    return (
      <div className="page-shell">
        <div className="editorial-header">
          <div>
            <span className="editorial-eyebrow">Client Privileges</span>
            <h1 className="editorial-h1">HOX Atelier Circle</h1>
          </div>
          <Link to={user ? '/account' : '/login'} className="btn-luxury-primary">
            {user ? 'View Member Profile' : 'Join via Sign In'}
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          <div className="glass-card" style={{ padding: 22 }}>
            <Award size={20} style={{ color: 'var(--warm-brown)', marginBottom: 10 }} />
            <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 24, margin: '0 0 8px' }}>
              Early Archive Drops
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
              48-hour priority access to numbered seasonal outerwear and heavyweight loopback releases.
            </p>
          </div>
          <div className="glass-card" style={{ padding: 22 }}>
            <Check size={20} style={{ color: 'var(--warm-brown)', marginBottom: 10 }} />
            <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 24, margin: '0 0 8px' }}>
              Complimentary Care
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
              Free express delivery above ₹499, priority 7-day exchanges, and tailored sizing advice via HOX AI.
            </p>
          </div>
          <div className="glass-card" style={{ padding: 22 }}>
            <Gift size={20} style={{ color: 'var(--warm-brown)', marginBottom: 10 }} />
            <h3 style={{ fontFamily: 'var(--font-editorial)', fontSize: 24, margin: '0 0 8px' }}>
              Private Codes
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
              Active client privileges including WELCOME10, SLIKK200, and ARCHIVE20 across checkout.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="editorial-header">
        <div>
          <span className="editorial-eyebrow">Client Concierge</span>
          <h1 className="editorial-h1">Contact Us</h1>
        </div>
        <Link to={user ? '/orders' : '/login'} className="btn-luxury-outline">
          Order Support
        </Link>
      </div>

      <div className="glass-card" style={{ padding: 28, maxWidth: 680 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--beige)', marginBottom: 12 }}>
          <Mail size={18} />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>support@thehox.atelier</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65, margin: '0 0 18px' }}>
          Questions on sizing, custom tailoring, order changes, or returns? Leave a note below or chat directly with HOX AI in the bottom corner.
        </p>

        {contactSent ? (
          <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-strong)', color: 'var(--success-text)', fontSize: 13 }}>
            Thanks — our concierge team received your note and responds within 24 hours.
          </div>
        ) : (
          <form
            onSubmit={e => {
              e.preventDefault();
              setContactSent(true);
              setContactMsg('');
              showToast('Message sent to THE HOX Concierge', 'success');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <textarea
              rows={4}
              required
              placeholder="Tell us your question or order ID..."
              value={contactMsg}
              onChange={e => setContactMsg(e.target.value)}
            />
            <div>
              <button type="submit" className="btn-luxury-primary">
                Send Inquiry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
