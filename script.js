'use strict';

/* ===== 基本データ ===== */
const CARDS = ['花', '月', '一', '二', '三'];
const PEOPLE = ['あなた', 'Bさん', 'Cさん', 'Dさん', 'Eさん'];
const ME = 'あなた';
const GUEST_SEATS = ['正客', '次客', '三客', '四客（末客）'];
const HANA_NAMES = ['初花', '二の花', '三の花', '仕舞花'];
const PHASES = ['zakime', 'shoka', 'r1', 'r2', 'r3', 'r4'];
const PHASE_TITLES = {
  zakime: '座を決める',
  shoka: '初花を決める',
  r1: '一服目（初花）',
  r2: '二服目（二の花）',
  r3: '三服目（三の花）',
  r4: '四服目（仕舞花）'
};

/* 流れ（並べ替え）用 */
const FLOW = [
  '札を引いて座を決める（花＝亭主、月＝正客、一・二・三＝次客・三客・四客）',
  '亭主が折据を正客の前に運び、仮座に着く',
  '正客から順に札を引き、最後に亭主が引く',
  '「花」の人が名乗り、初花として点前座に進む',
  '初花が茶杓を取ると、折据が回される',
  '茶碗が出されたら名乗り、「月」の人がお茶をいただく',
  '「花」の人が次の点前（二の花）をする',
  '二の花・三の花でも同じように繰り返す',
  '仕舞花が茶杓を取ると、最後の折据をすみかけで回す',
  '末客が仕舞花の札を回収し、「月」の人が最後の一服をいただく',
  '茶碗が戻ったら総礼'
];

const $ = (id) => document.getElementById(id);

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function holderOf(card) {
  return PEOPLE.find((p) => S.hands[p] === card);
}

/* ===== あそぶ ===== */
let S;

function newGame() {
  S = {
    phase: -1,
    tea: null,              // 仮座・点前座にいる人
    guests: [null, null, null, null],
    hands: {},
    revealed: false,
    teaStarted: false,
    score: 0,
    total: 0,
    steps: [],
    stepIndex: 0
  };
  nextPhase();
}

function nextPhase() {
  S.phase++;
  if (S.phase >= PHASES.length) { endGame(); return; }
  const ph = PHASES[S.phase];
  S.revealed = false;
  S.hands = {};
  S.steps = buildSteps(ph);
  S.stepIndex = 0;
  $('phase-title').textContent = PHASE_TITLES[ph];
  $('mycard').innerHTML = '';
  renderSeats();
  renderScore();
  runStep();
}

function renderScore() {
  $('score').textContent = S.total ? `正解 ${S.score} / ${S.total}` : '';
}

function renderSeats() {
  const rows = [[S.teaStarted ? '点前座' : '仮座（亭主）', S.tea]];
  S.guests.forEach((p, i) => rows.push([GUEST_SEATS[i], p]));
  const tbody = $('seats');
  tbody.innerHTML = '';
  rows.forEach(([seat, p]) => {
    const tr = document.createElement('tr');
    if (p === ME) tr.className = 'me';
    const card = S.revealed && p && S.hands[p] ? S.hands[p] : '';
    tr.innerHTML = `<th>${seat}</th><td>${p || '—'}</td><td class="c">${card}</td>`;
    tbody.appendChild(tr);
  });
}

function showMyCard() {
  const c = S.hands[ME];
  $('mycard').innerHTML = c ? `あなたの札<span class="card">${c}</span>` : '';
}

/* 点前座への移動。花の人の元の席に、前の点前者が入る */
function moveToTea(p) {
  if (p === S.tea) {
    if (!S.teaStarted) { S.teaStarted = true; return `亭主（${p}）が仮座からそのまま点前座へ進みます。`; }
    return `${p}が続けて点前をします。`;
  }
  const idx = S.guests.indexOf(p);
  const old = S.tea;
  S.guests[idx] = old;
  S.tea = p;
  S.teaStarted = true;
  return `${p}が点前座へ進み、${old}は${GUEST_SEATS[idx]}の席に入ります。`;
}

function doDraw(ph) {
  if (ph === 'r4') {
    // 仕舞花はすでに決まっている。客4人で月・一・二・三
    const cs = shuffle(['月', '一', '二', '三']);
    S.hands = { [S.tea]: '花' };
    PEOPLE.filter((p) => p !== S.tea).forEach((p, i) => { S.hands[p] = cs[i]; });
    return;
  }
  do {
    const cs = shuffle(CARDS);
    S.hands = {};
    PEOPLE.forEach((p, i) => { S.hands[p] = cs[i]; });
  } while (ph.startsWith('r') && S.hands[S.tea] === '月'); // 点前者は自分の茶を飲まない
}

/* 各段階のステップを組み立てる */
function buildSteps(ph) {
  const st = [];
  const roleOptions = ['お茶をいただく（月）', '次の点前をする（花）', '役なし（そのまま）'];

  if (ph === 'zakime') {
    st.push({ type: 'text', text: '5人で平花月をします。\nまず折据の札を引いて、座る場所を決めます。' });
    st.push({ type: 'draw' });
    st.push({ type: 'q', make: () => {
      const c = S.hands[ME];
      return {
        q: `あなたは「${c}」を引きました。どこに座りますか？`,
        options: ['亭主', '正客', '次客', '三客', '四客（末客）'],
        answer: CARDS.indexOf(c),
        explain: '最初の札は座決め。花＝亭主、月＝正客、一＝次客、二＝三客、三＝四客（末客）。'
      };
    }});
    st.push({ type: 'reveal', run: () => {
      S.tea = holderOf('花');
      S.guests = ['月', '一', '二', '三'].map(holderOf);
      return `亭主は${S.tea}。正客は${S.guests[0]}です。`;
    }});
  }

  if (ph === 'shoka') {
    st.push({ type: 'text', text: '亭主が折据を正客の前に運び、仮座に着きます。\n正客から順に札を引き、最後に亭主が引きます。' });
    st.push({ type: 'draw' });
    st.push({ type: 'q', make: () => {
      const c = S.hands[ME];
      let explain = '一・二・三は役なし。そのまま待ちます。';
      if (c === '花') explain = '花を引いた人が「初花」として最初の一服を点てます。';
      if (c === '月') explain = 'まだ点てたお茶がないので、ここで月を引いても飲みません。最初の折据で意味があるのは「花」だけです。';
      return {
        q: `あなたの札は「${c}」。どうしますか？`,
        options: ['点前をする（初花）', 'お茶をいただく', '役なし（そのまま）'],
        answer: c === '花' ? 0 : 2,
        explain
      };
    }});
    st.push({ type: 'q', make: () => ({
      q: '最初の折据で名乗るのは？',
      options: ['「花」の人だけ', '「花」と「月」の人', '全員'],
      answer: 0,
      explain: '最初は「花」の人だけが「はな」と名乗ります。'
    })});
    st.push({ type: 'reveal', run: () => {
      const h = holderOf('花');
      return `初花は${h}。\n${moveToTea(h)}`;
    }});
  }

  if (/^r[123]$/.test(ph)) {
    const k = Number(ph[1]);
    st.push({ type: 'text', make: () => `${HANA_NAMES[k - 1]}（${S.tea}）が点前をしています。` });
    st.push({ type: 'q', make: () => (S.tea === ME ? {
      q: '点前中のあなた。折据が回されるのはいつ？',
      options: ['点前者が茶杓を取ったとき', '茶碗を客に出したとき', '総礼のとき'],
      answer: 0,
      explain: '点前者が茶杓を取ると、折据が回されます。'
    } : null)});
    st.push({ type: 'text', make: () => '点前者が茶杓を取りました。折据が回されます。' });
    st.push({ type: 'draw' });
    st.push({ type: 'q', make: () => {
      const c = S.hands[ME];
      let answer = 2;
      let explain = '一・二・三は役なし。そのまま待ちます。';
      if (c === '月') { answer = 0; explain = `月を引いた人が、いま点てている${k}服目をいただきます。`; }
      if (c === '花') {
        answer = 1;
        explain = S.tea === ME
          ? '続けて次の点前をします。同じ人が続けて花になることもあります。'
          : `次の「${HANA_NAMES[k]}」として点前をします。`;
      }
      return { q: `あなたの札は「${c}」。どうしますか？`, options: roleOptions, answer, explain };
    }});
    st.push({ type: 'q', make: () => {
      const c = S.hands[ME];
      if (c !== '花' && c !== '月') return null;
      return {
        q: '茶碗が出されました。何と名乗りますか？',
        options: ['「はな」', '「つき」', '名乗らない'],
        answer: c === '花' ? 0 : 1,
        explain: '茶碗が出されたら、自分の札を名乗ります。'
      };
    }});
    st.push({ type: 'reveal', run: () => {
      const t = holderOf('月');
      const h = holderOf('花');
      return `月：${t}が${k}服目をいただきます。\n花：${h}が次の${HANA_NAMES[k]}。\n${moveToTea(h)}`;
    }});
  }

  if (ph === 'r4') {
    const sumikake = {
      q: '最後の折据は、どう送られますか？',
      options: ['すみかけ（斜め）にして送る', 'ふつうに送る', '送らない'],
      answer: 0,
      explain: '「これで最後」の合図として、折据を斜め（すみかけ）にして送ります。'
    };
    st.push({ type: 'text', make: () => `仕舞花（${S.tea}）が点前をしています。\n茶杓を取ると、最後の折据が回されます。` });
    st.push({ type: 'q', make: () => sumikake });
    st.push({ type: 'draw' });
    st.push({ type: 'q', make: () => {
      if (S.tea === ME) {
        return {
          q: '仕舞花のあなた。札を回収しに来るのは？',
          options: ['末客', '正客', '月を引いた人'],
          answer: 0,
          explain: '末客は札を引いたあと、折据を点前座まで運んで仕舞花の札を回収します。'
        };
      }
      const c = S.hands[ME];
      return {
        q: `あなたの札は「${c}」。どうしますか？`,
        options: roleOptions,
        answer: c === '月' ? 0 : 2,
        explain: c === '月'
          ? '月の人が名乗り、最後の一服をいただきます。'
          : '最後は仕舞花がすでに決まっているので、花は名乗りません。月の人だけが名乗ります。'
      };
    }});
    st.push({ type: 'q', make: () => (S.guests[3] === ME ? {
      q: 'あなたは末客。札を引いたあと、折据はどうしますか？',
      options: ['点前座まで運び、仕舞花の札を回収する', '正客に返す', 'そのまま膝前に置く'],
      answer: 0,
      explain: '末客が折据を点前座まで運び、仕舞花の札を回収します。'
    } : null)});
    st.push({ type: 'reveal', last: true, run: () => {
      const t = holderOf('月');
      return `月：${t}が最後の一服をいただきます。\n茶碗が戻ったら総礼。おつかれさまでした。`;
    }});
  }

  return st;
}

function advance() {
  S.stepIndex++;
  runStep();
}

function addP(parent, text, cls) {
  const p = document.createElement('p');
  p.textContent = text;
  if (cls) p.className = cls;
  parent.appendChild(p);
  return p;
}

function addBtn(parent, label, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', fn);
  parent.appendChild(b);
  return b;
}

function runStep() {
  const area = $('stage');
  area.innerHTML = '';
  if (S.stepIndex >= S.steps.length) return;
  const step = S.steps[S.stepIndex];
  const ph = PHASES[S.phase];

  if (step.type === 'text') {
    addP(area, step.make ? step.make() : step.text);
    addBtn(area, 'つぎへ', advance);
    return;
  }

  if (step.type === 'draw') {
    if (ph === 'r4' && S.tea === ME) {
      doDraw(ph);
      addP(area, 'あなたは仕舞花として点前中。客が札を引いています。');
      addBtn(area, 'つぎへ', advance);
      return;
    }
    addP(area, '折据が回ってきました。');
    addBtn(area, '札を引く', () => { doDraw(ph); showMyCard(); advance(); });
    return;
  }

  if (step.type === 'q') {
    const q = step.make();
    if (!q) { advance(); return; }
    addP(area, q.q);
    const box = document.createElement('div');
    box.className = 'choices';
    area.appendChild(box);
    const buttons = q.options.map((opt, i) => {
      const b = addBtn(box, opt, () => {
        buttons.forEach((x) => { x.disabled = true; });
        buttons[q.answer].classList.add('ok');
        const right = i === q.answer;
        if (!right) b.classList.add('ng');
        S.total++;
        if (right) S.score++;
        renderScore();
        addP(area, right ? '○ 正解' : '× ちがいます', 'result');
        addP(area, q.explain);
        addBtn(area, 'つぎへ', advance);
      });
      return b;
    });
    return;
  }

  if (step.type === 'reveal') {
    const text = step.run();
    S.revealed = true;
    renderSeats();
    addP(area, 'みんなの札を見てみましょう。');
    addP(area, text);
    addBtn(area, step.last ? '結果を見る' : '次へ進む', nextPhase);
  }
}

function endGame() {
  $('phase-title').textContent = 'おしまい';
  $('mycard').innerHTML = '';
  const area = $('stage');
  area.innerHTML = '';
  addP(area, `${S.total}問中 ${S.score}問 正解でした。`, 'result');
  addP(area, '札は毎回ちがうので、くり返すといろいろな役を体験できます。');
  addBtn(area, 'もう一度あそぶ', newGame);
}

/* ===== ながれ ===== */
let F;

function newFlow() {
  F = { next: 0, order: shuffle(FLOW.map((_, i) => i)) };
  $('flow-msg').textContent = '';
  renderFlow();
}

function renderFlow() {
  const done = $('flow-done');
  done.innerHTML = '';
  for (let i = 0; i < F.next; i++) {
    const li = document.createElement('li');
    li.textContent = FLOW[i];
    done.appendChild(li);
  }
  const pool = $('flow-pool');
  pool.innerHTML = '';
  F.order.filter((i) => i >= F.next).forEach((i) => {
    addBtn(pool, FLOW[i], () => {
      if (i === F.next) {
        F.next++;
        $('flow-msg').textContent = F.next === FLOW.length ? 'できました！' : '';
        renderFlow();
      } else {
        $('flow-msg').textContent = 'ちがいます。もう一度考えてみましょう。';
      }
    });
  });
}

/* ===== タブ ===== */
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== tab.dataset.tab; });
  });
});

$('flow-reset').addEventListener('click', newFlow);

newGame();
newFlow();
