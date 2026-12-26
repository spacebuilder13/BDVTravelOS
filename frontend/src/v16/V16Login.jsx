import React from 'react';
import { ArrowRight, Check, Moon, Sun } from 'lucide-react';
import { LOGIN } from '../constants/testIds';
import { ROLE_LABELS } from '../constants/roles';
import { useTheme } from '../contexts/ThemeContext';
import { useUiVersion } from '../contexts/UiVersionContext';
import { usePinSignIn } from '../hooks/usePinSignIn';
import { Mountains, Wordmark } from './Brand';

const Stamp = () => <img className="v16-stamp" src="/assets/v16/get-glocal.webp" alt="Get Glocal" draggable={false} />;

const HINTS = {
  pin: 'Choose your team profile and enter your four-digit PIN.',
  choose: 'Your starter PIN is not safe to keep. Choose a new four-digit PIN.',
  confirm: 'Enter the new PIN again to confirm it.',
};
const BUTTONS = { pin: 'Sign in', choose: 'Continue', confirm: 'Save new PIN' };

export default function V16Login() {
  const { isDark, toggleTheme } = useTheme();
  const { setV16 } = useUiVersion();
  const { staffList, loadingStaff, selectedStaff, selectStaff, pin, setPin, submit, loading, error, step } = usePinSignIn();
  const canSubmit = !!selectedStaff && pin.length === 4 && !loading;

  const onSubmit = (e) => {
    e.preventDefault();
    if (canSubmit) submit(pin);
  };

  return (
    <div className="v16-signin">
      <div className="v16-welcome">
        <div className="v16-lockup">
          <Stamp />
          <h1><Wordmark /></h1>
          <p>Blue Diamond Voyage</p>
        </div>
        <Mountains />
      </div>

      <div className="v16-signin-side">
        <form className="v16-panel v16-login" onSubmit={onSubmit}>
          <div className="v16-login-brand"><Stamp /><Wordmark /></div>
          <div className="v16-between">
            <h2>{step === 'pin' ? 'Sign in' : 'Choose a new PIN'}</h2>
            <button type="button" className="v16-btn plain" onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <p className="v16-hint">{HINTS[step]}</p>

          {step === 'pin' && (
            <div className="v16-people" role="radiogroup" aria-label="Team profile">
              {loadingStaff && <p className="v16-hint">Loading team profiles…</p>}
              {staffList.map(staff => {
                const selected = selectedStaff?.id === staff.id;
                return (
                  <button type="button" key={staff.id} role="radio" aria-checked={selected} className="v16-person"
                    data-testid={LOGIN.staffCard(staff.id)} onClick={() => selectStaff(staff)}>
                    <span>
                      <span className="v16-person-name">
                        <span className="v16-avatar">{staff.initials || staff.name.charAt(0)}</span>{staff.name}
                      </span>
                      <span className="v16-person-role">{ROLE_LABELS[staff.role] || staff.role}</span>
                    </span>
                    {selected && <Check size={18} />}
                  </button>
                );
              })}
            </div>
          )}

          <input className="v16-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={4}
            placeholder="• • • •" aria-label={step === 'pin' ? 'Four-digit PIN' : 'New four-digit PIN'}
            data-testid={LOGIN.pinInput} value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, ''))} />
          {error && <p className="v16-error" role="alert" data-testid="login-error-message">{error}</p>}
          <button type="submit" className="v16-btn primary" data-testid={LOGIN.submit} disabled={!canSubmit}>
            <ArrowRight size={18} />{loading ? 'Please wait…' : BUTTONS[step]}
          </button>
          <button type="button" className="v16-link" onClick={() => setV16(false)}>Back to the current version</button>
        </form>
      </div>
    </div>
  );
}
