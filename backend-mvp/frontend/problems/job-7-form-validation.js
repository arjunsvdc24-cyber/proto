// frontend/problems/job-7-form-validation.js
// Job 7: Fix form validation — submit on invalid email
// User is given a form that submits even when the email is invalid.

const spec = `Build a SignupForm component with email validation.

Requirements:
  - Email input (class="email-input")
  - Submit button (class="submit-btn")
  - Submit button is DISABLED when the email is invalid
  - An email is valid if it contains "@" and "." (basic check, not RFC 5322)
  - When the email is invalid AND has been touched (user has typed then blurred), show an error message in <span class="error-msg">
  - Error message disappears when the user types again
  - When the form is submitted (via onSubmit prop), it is only called with valid emails

Props:
  - onSubmit(email: string) — your callback, called only on valid submission

State: useState for email, useState for touched

DOM contract:
  - input has class="email-input" and type="email"
  - submit button has class="submit-btn"
  - error span (when shown) has class="error-msg"
  - form wrapper has class="signup-form"
  - onSubmit is exposed via window.__lastSubmitCalls — append to that array
`;

const brokenCode = `// Build a SignupForm component with email validation.
// BUG: form submits regardless of whether the email is valid.

const { useState } = React;

function SignupForm({ onSubmit }) {
  const [email, setEmail] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    // BUG: no validation, calls onSubmit for any email
    onSubmit(email);
  }

  // BUG: there is no "touched" state, no validation, no error message

  return (
    <form className="signup-form" onSubmit={handleSubmit}>
      <input
        className="email-input"
        type="email"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <button className="submit-btn" type="submit">Sign up</button>
    </form>
  );
}

module.exports = SignupForm;
`;

const hiddenTests = [
  {
    id: 'test-1',
    description: 'Submit button is disabled when email is empty',
    run: async ({ render, wait }) => {
      render();
      await wait(20);
      const btn = document.querySelector('.submit-btn');
      if (!btn.disabled) throw new Error('Submit should be disabled when email is empty');
    }
  },
  {
    id: 'test-2',
    description: 'Submit button is disabled when email is invalid (no @)',
    run: async ({ render, setInput, wait }) => {
      render();
      setInput('.email-input', 'notanemail');
      await wait(20);
      const btn = document.querySelector('.submit-btn');
      if (!btn.disabled) throw new Error('Submit should be disabled for invalid email');
    }
  },
  {
    id: 'test-3',
    description: 'Submit button is enabled when email is valid',
    run: async ({ render, setInput, wait }) => {
      render();
      setInput('.email-input', 'user@example.com');
      await wait(20);
      const btn = document.querySelector('.submit-btn');
      if (btn.disabled) throw new Error('Submit should be enabled for valid email');
    }
  },
  {
    id: 'test-4',
    description: 'Clicking submit on a valid email calls onSubmit with the email',
    run: async ({ render, setInput, click, wait, getSubmitCalls }) => {
      render();
      window.__lastSubmitCalls = [];
      setInput('.email-input', 'user@example.com');
      await wait(20);
      click('.submit-btn');
      await wait(50);
      const calls = getSubmitCalls();
      if (calls.length !== 1) throw new Error(`Expected 1 onSubmit call, got ${calls.length}`);
      if (calls[0] !== 'user@example.com') throw new Error(`Expected 'user@example.com', got '${calls[0]}'`);
    }
  },
  {
    id: 'test-5',
    description: 'Clicking submit on an invalid email does NOT call onSubmit',
    run: async ({ render, setInput, click, wait, getSubmitCalls }) => {
      render();
      window.__lastSubmitCalls = [];
      setInput('.email-input', 'notanemail');
      await wait(20);
      // The button is disabled, so clicking should be a no-op
      click('.submit-btn');
      await wait(50);
      const calls = getSubmitCalls();
      if (calls.length !== 0) throw new Error(`Expected 0 onSubmit calls for invalid email, got ${calls.length}`);
    }
  }
];

module.exports = {
  spec,
  brokenCode,
  hiddenTests,
  id: 'job-7-form-validation',
  title: 'Fix form validation — submit on invalid'
};
