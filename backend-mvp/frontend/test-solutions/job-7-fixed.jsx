// Fixed solution for Job 7: SignupForm validation
// The fix: track "touched" state, validate email, disable submit on invalid.

const { useState } = React;

function SignupForm({ onSubmit }) {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);

  const isValid = email.includes('@') && email.includes('.');

  function handleSubmit(e) {
    e.preventDefault();
    if (!isValid) return;
    onSubmit(email);
  }

  return (
    <form className="signup-form" onSubmit={handleSubmit}>
      <input
        className="email-input"
        type="email"
        value={email}
        onChange={e => { setEmail(e.target.value); setTouched(true); }}
        onBlur={() => setTouched(true)}
      />
      {touched && !isValid && (
        <span className="error-msg">Please enter a valid email</span>
      )}
      <button className="submit-btn" type="submit" disabled={!isValid}>Sign up</button>
    </form>
  );
}

module.exports = SignupForm;
