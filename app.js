const heart = document.querySelector('.border i');
const box = document.querySelector('.border');

heart.addEventListener('click', () => {
    const liked = heart.classList.toggle('liked');

    heart.classList.toggle('fa-regular');
    heart.classList.toggle('fa-solid');

    // reset + pop
    heart.classList.remove('pop');
    void heart.offsetWidth;
    heart.classList.add('pop');

    if (liked) bigConfetti();
});

function bigConfetti() {
    const colors = [
        '#ff1744',
        '#ff9100',
        '#ffea00',
        '#00e676',
        '#2979ff',
        '#d500f9'
    ];

    for (let i = 0; i < 20; i++) {
        const c = document.createElement('span');
        c.className = 'confetti';

        c.style.background =
            colors[Math.floor(Math.random() * colors.length)];

        /* BIG spread */
        c.style.setProperty('--x', `${(Math.random() - 0.5) * 220}px`);
        c.style.setProperty('--y', `${(Math.random() - 0.5) * 220}px`);

        box.appendChild(c);

        setTimeout(() => c.remove(), 900);
    }
}
