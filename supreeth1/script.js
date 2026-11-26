const buttons = [...document.querySelectorAll(".number-tile button")];
const status = document.querySelector("#status");
const resetButton = document.querySelector("#reset");
const welcomeScreen = document.querySelector("#welcome-screen");
const numberBoard = document.querySelector("#number-board");
const startButton = document.querySelector("#start-button");
const loginScreen = document.querySelector("#login-screen");
const loginForm = document.querySelector("#login-form");
const loginTitle = document.querySelector("#login-title");
const loginSubmit = document.querySelector("#login-submit");
const loginFeedback = document.querySelector("#login-feedback");
const loginSwitch = document.querySelector("#login-switch");
const signedInAs = document.querySelector("#signed-in-as");
const signOutButton = document.querySelector("#sign-out");
const mathBoard = document.querySelector("#math-board");
const mathTitle = document.querySelector("#math-title");
const mathQuestion = document.querySelector("#math-question");
const answerForm = document.querySelector("#answer-form");
const answerInput = document.querySelector("#answer");
const mathFeedback = document.querySelector("#math-feedback");
const nextQuestionButton = document.querySelector("#next-question");
const mathHomeButton = document.querySelector("#math-home");
const numbersHomeButton = document.querySelector("#numbers-home");
const numberGrid = document.querySelector(".number-grid");
const numberTiles = [...numberGrid.querySelectorAll(".number-tile")];
let nextNumber = 1;
let activity = "addition";
let correctAnswer = 0;
let authMode = "login";
const escapeAttempts = new Map();

function shuffleNumberTiles() {
  const shuffled = [...numberTiles];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  shuffled.forEach((tile) => numberGrid.append(tile));
}

function dodgeNumberTile(tile) {
  const button = tile.querySelector("button");
  const number = Number(button.textContent.trim());
  const attempts = escapeAttempts.get(number) || 0;
  if (button.disabled || attempts >= 2) return;

  const currentTiles = [...numberGrid.children];
  const oldIndex = currentTiles.indexOf(tile);
  const otherTiles = currentTiles.filter((item) => item !== tile);
  let newIndex = Math.floor(Math.random() * otherTiles.length);
  if (newIndex >= oldIndex) newIndex += 1;
  otherTiles.splice(newIndex, 0, tile);
  otherTiles.forEach((item) => numberGrid.append(item));
  escapeAttempts.set(number, attempts + 1);
}

function resetNumberRound() {
  nextNumber = 1;
  escapeAttempts.clear();
  shuffleNumberTiles();
  buttons.forEach((button) => {
    button.disabled = Number(button.textContent.trim()) !== 1;
    button.closest(".number-tile").classList.remove("completed");
  });
  status.textContent = "Press 1 to begin!";
  resetButton.hidden = true;
}

numberTiles.forEach((tile) => {
  tile.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") dodgeNumberTile(tile);
  });
});

async function enterActivities(user) {
  loginScreen.hidden = true;
  welcomeScreen.hidden = false;
  signedInAs.textContent = `Signed in as ${user.email}`;
}

async function checkSession() {
  try {
    const response = await fetch("/api/me");
    const data = await response.json();
    if (response.ok && data.user) await enterActivities(data.user);
  } catch {
    loginFeedback.textContent = "Could not reach the server. Please try again.";
    loginFeedback.className = "login-note error";
  }
}

loginSwitch.addEventListener("click", () => {
  authMode = authMode === "login" ? "register" : "login";
  const registering = authMode === "register";
  loginTitle.textContent = registering ? "Create your account" : "Welcome back";
  loginSubmit.textContent = registering ? "Create account" : "Sign in";
  loginSwitch.innerHTML = registering
    ? 'Already have an account? <button type="button">Sign in</button>'
    : 'New here? <button type="button">Create an account</button>';
  loginFeedback.textContent = "";
  loginFeedback.className = "login-note";
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginFeedback.textContent = "";
  loginFeedback.className = "login-note";
  loginSubmit.disabled = true;
  try {
    const response = await fetch(`/api/auth/${authMode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: loginForm.elements.email.value,
        password: loginForm.elements.password.value,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not sign in.");
    await enterActivities(data.user);
  } catch (error) {
    loginFeedback.textContent = error.message || "Could not reach the server. Please try again.";
    loginFeedback.className = "login-note error";
  } finally {
    loginSubmit.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  await fetch("/api/auth/logout", { method: "POST" });
  welcomeScreen.hidden = true;
  loginScreen.hidden = false;
  loginForm.elements.password.value = "";
});

checkSession();

function makeQuestion() {
  let first = Math.floor(Math.random() * 10) + 1;
  let second = Math.floor(Math.random() * 10) + 1;

  if (activity === "subtraction" && second > first) {
    [first, second] = [second, first];
  }

  const operator = activity === "addition" ? "+" : "−";
  correctAnswer = activity === "addition" ? first + second : first - second;
  mathQuestion.textContent = `${first} ${operator} ${second} = ?`;
  answerInput.value = "";
  answerInput.disabled = false;
  answerForm.querySelector("button[type='submit']").disabled = false;
  mathFeedback.textContent = "";
  mathFeedback.className = "math-feedback";
  nextQuestionButton.hidden = true;
}

startButton.addEventListener("click", () => {
  resetNumberRound();
  welcomeScreen.hidden = true;
  numberBoard.hidden = false;
  buttons.find((button) => Number(button.textContent.trim()) === 1).focus();
});

numbersHomeButton.addEventListener("click", () => {
  numberBoard.hidden = true;
  welcomeScreen.hidden = false;
});

document.querySelectorAll(".math-choice").forEach((button) => {
  button.addEventListener("click", () => {
    activity = button.dataset.activity;
    mathTitle.textContent = activity === "addition" ? "Addition" : "Subtraction";
    welcomeScreen.hidden = true;
    mathBoard.hidden = false;
    makeQuestion();
    answerInput.focus();
  });
});

answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (answerInput.value === "") return;

  if (Number(answerInput.value) === correctAnswer) {
    mathFeedback.textContent = "Nin amman!";
    mathFeedback.classList.add("correct");
    answerInput.disabled = true;
    answerForm.querySelector("button[type='submit']").disabled = true;
    nextQuestionButton.hidden = false;
    nextQuestionButton.focus();
  } else {
    mathFeedback.textContent = "Not quite. Try again!";
    mathFeedback.classList.add("incorrect");
    answerInput.focus();
    answerInput.select();
  }
});

nextQuestionButton.addEventListener("click", () => {
  makeQuestion();
  answerInput.focus();
});

mathHomeButton.addEventListener("click", () => {
  mathBoard.hidden = true;
  welcomeScreen.hidden = false;
});

buttons.forEach((button) => {
  button.addEventListener("click", () => {
    const pressedNumber = Number(button.textContent.trim());
    if (pressedNumber !== nextNumber) return;

    button.disabled = true;
    button.closest(".number-tile").classList.add("completed");
    nextNumber += 1;

    if (nextNumber <= buttons.length) {
      const nextButton = buttons.find((item) => Number(item.textContent.trim()) === nextNumber);
      nextButton.disabled = false;
      status.textContent = `Great! Now press ${nextNumber}.`;
      nextButton.focus();
    } else {
      status.textContent = "Amazing! You pressed all the numbers in order!";
      resetButton.hidden = false;
      resetButton.focus();
    }
  });
});

resetButton.addEventListener("click", () => {
  resetNumberRound();
  buttons.find((button) => Number(button.textContent.trim()) === 1).focus();
});
