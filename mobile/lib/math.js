// Hard math problems for the wake-up mission: two-digit multiplication mixed
// with three-digit addition/subtraction. Answers are always integers.
function rand(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function generateProblem() {
  const a = rand(13, 39);
  const b = rand(13, 29);
  const c = rand(47, 289);
  const variant = rand(0, 2);
  if (variant === 0) {
    return { question: `${a} × ${b} + ${c}`, answer: a * b + c };
  }
  if (variant === 1) {
    return { question: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  return { question: `${c} + ${a} × ${b}`, answer: c + a * b };
}

export function generateSet(count) {
  const set = [];
  for (let i = 0; i < count; i++) set.push(generateProblem());
  return set;
}
