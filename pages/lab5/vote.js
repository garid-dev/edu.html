const counts = [0, 0];
const choices = document.querySelectorAll('.vote-option');
const values = document.querySelectorAll('.vote-value');
const bars = document.querySelectorAll('.vote-meter span');
const totalLabel = document.querySelector('.vote-total');

function updateVote() {
  const total = counts[0] + counts[1];
  const left = total === 0 ? 50 : counts[0] / total * 100;
  const widths = [left, 100 - left];
  const rounded = Math.round(left);
  const labels = [rounded, 100 - rounded];

  counts.forEach((count, index) => {
    values[index].textContent = count + ' санал · ' + labels[index] + '%';
    bars[index].style.width = widths[index] + '%';
  });
  totalLabel.textContent = total;
}

choices.forEach((button, index) => {
  button.addEventListener('click', () => {
    counts[index] += 1;
    updateVote();
  });
});

document.querySelector('.vote-reset').addEventListener('click', () => {
  counts.fill(0);
  updateVote();
});
updateVote();
