// Input and animation element references
let usernameInput = document.querySelector(".username");
let emailInput = document.querySelector(".email");
let face = document.querySelector(".face");
let tongue = document.querySelector(".tongue");
let passwordInputs = document.querySelectorAll(".password");
let showPasswordButtons = document.querySelectorAll(".password-button");
let authFeedback = document.querySelector("#auth-feedback");
let loginForm = document.querySelector('form[action="/login"]');
let signupForm = document.querySelector('form[action="/signup"]');

// Eye icon assets
const eyeOpen = "svg/visibility_31dp_000000_FILL1_wght400_GRAD0_opsz24.svg";
const eyeClosed = "svg/visibility_off_31dp_000000_FILL1_wght400_GRAD0_opsz24.svg";

function setAuthFeedback(message = "", tone = "") {
  if (!authFeedback) return;
  authFeedback.textContent = message;
  authFeedback.classList.remove("is-error", "is-success");
  if (tone) {
    authFeedback.classList.add(tone);
  }
}

function syncFeedbackFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  const info = params.get("info");

  if (error) {
    setAuthFeedback(error, "is-error");
  } else if (info) {
    setAuthFeedback(info, "is-success");
  }
}

async function checkUserExists(identifier) {
  const response = await fetch(`/api/auth/check-user?identifier=${encodeURIComponent(identifier)}`, {
    credentials: "same-origin"
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || "Unable to verify account.");
  }

  return Boolean(payload.exists);
}

function submitNativeForm(form) {
  HTMLFormElement.prototype.submit.call(form);
}

function bindUserExistenceChecks() {
  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const identifier = loginForm.querySelector('[name="username"]')?.value.trim() || "";

    if (!identifier) {
      setAuthFeedback("Email is required.", "is-error");
      return;
    }

    try {
      setAuthFeedback("Checking your account...");
      const exists = await checkUserExists(identifier);
      if (!exists) {
        setAuthFeedback("Signup required. Please create an account first.", "is-error");
        return;
      }

      setAuthFeedback("Account found. Signing you in...", "is-success");
      submitNativeForm(loginForm);
    } catch (error) {
      setAuthFeedback(error.message || "Unable to verify account.", "is-error");
    }
  });

  signupForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const identifier = signupForm.querySelector('[name="email"]')?.value.trim() || "";

    if (!identifier) {
      setAuthFeedback("Email is required.", "is-error");
      return;
    }

    try {
      setAuthFeedback("Checking account availability...");
      const exists = await checkUserExists(identifier);
      if (exists) {
        setAuthFeedback("Account already exists. Please sign in instead.", "is-error");
        return;
      }

      setAuthFeedback("Creating your account...", "is-success");
      submitNativeForm(signupForm);
    } catch (error) {
      setAuthFeedback(error.message || "Unable to verify account.", "is-error");
    }
  });
}

// Update both hands to a single state: normal, hide, or peek
function setHands(mode) {
  document.querySelectorAll(".hand").forEach((hand) => {
    hand.classList.remove("hide", "peek");
    if (mode) hand.classList.add(mode);
  });
}

// Move face based on current input length
function trackFace(input) {
  if (!input || !face) return;

  input.addEventListener("focus", () => {
    let length = Math.min(input.value.length - 16, 19);
    setHands();
    face.style.setProperty("--rotate-head", `${-length}deg`);
  });

  input.addEventListener("blur", () => {
    face.style.setProperty("--rotate-head", "0deg");
  });

  input.addEventListener(
    "input",
    _.throttle((event) => {
      let length = Math.min(event.target.value.length - 16, 19);
      face.style.setProperty("--rotate-head", `${-length}deg`);
    }, 100)
  );
}

// Face follows username and email typing
trackFace(usernameInput);
trackFace(emailInput);

// Password focus controls hand + tongue animation
passwordInputs.forEach((passwordInput) => {
  passwordInput.addEventListener("focus", () => {
    setHands("hide");
    if (tongue) tongue.classList.remove("breath");
  });

  passwordInput.addEventListener("blur", () => {
    setHands();
    if (tongue) tongue.classList.add("breath");
  });
});

// Eye button toggles password visibility and icon
showPasswordButtons.forEach((showPasswordButton) => {
  showPasswordButton.addEventListener("click", (event) => {
    event.preventDefault();

    let passwordInput = showPasswordButton
      .closest("label")
      ?.querySelector(".password");
    let eyeIcon = showPasswordButton.querySelector(".eyeIcon");
    if (!passwordInput || !eyeIcon) return;

    if (passwordInput.type === "password") {
      passwordInput.type = "text";
      eyeIcon.src = eyeClosed;
      setHands("peek");
    } else {
      passwordInput.type = "password";
      eyeIcon.src = eyeOpen;
      setHands("hide");
    }
  });
});

// Ensure icon matches initial input type on page load
showPasswordButtons.forEach((showPasswordButton) => {
  let passwordInput = showPasswordButton.closest("label")?.querySelector(".password");
  let eyeIcon = showPasswordButton.querySelector(".eyeIcon");
  if (!passwordInput || !eyeIcon) return;

  eyeIcon.src = passwordInput.type === "password" ? eyeOpen : eyeClosed;
});

syncFeedbackFromQuery();
bindUserExistenceChecks();
