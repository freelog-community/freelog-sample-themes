// SHA-256 of the original JSON.stringify snapshots. A title match alone
// would overwrite a coach's changes, even a single edited step note.
const originals = new Set([
  '4edb8d246d2a18f9067468565a3ada858e68fb7e72402719acfc27c7c479181a',
  '9399014caf049c4d0c62a1a6eef05317fc4686869911afe678c6e770ef88ff3c',
  '71fe081866513312035f38af9dbc30ee797850f101617034636db3840ae7f767',
  '2cfb7b3f45bbb56ecebcf5f64b8167f948e03368f378ce475693c5cf9ffd0219',
  // v5: 空侧挡拆
  '7c578862a0220a3b2a050ddf8a21c3bb5faefdeed96f37405183437fffb1a8e1',
  // v6: remove the pause after the screen or catch, and lead the shooter.
  '4e9507c43081fbf106646c9e69c68cd6a5c910f1b634dc3b37d02743cabf372c', // 低位分切
  '65fd094972be18bc3238971c31becb53b21fa720d8ce158aa190b04c0852e7e6', // 先挡掩护人
  'd702e9bf5e08d0987b9640d53d6dd558b8f3f20b2ceec1df86d26a4461432d5a', // 幽灵掩护
  '95bbe5831837aff259c00409a06521c483eb9dac720fad1185a6739c43d2c049', // 底线突破
  '49ce54573c26dfcb82c3125e4006f268bfaeb3078b75873c4b173ec2333f3b21', // 底角上提
  'f4f6818dfcdca1cb574ee42f764b087513537e4f20f3bee3c27cfdc52e3d76fb', // 挡后再掩护
  'fe4458cfe0a6e82706a5ce09511951f1baec4c6b2d6ea4f9ee04b8207b5d55fa', // 电梯门双掩护
  '52bd4679f165e5ce5cdb3c31477e10f86984d93515664afbb55e8288e3f12cf2', // 西班牙挡拆
  'e8df9139a6c07c761e6d1c3694668bc50be8bed8383c059ba28472979d1cc92b', // 连续双挡
  'abc4f6a488502e159a260fff51c2754eccd2f5241115ce95e1cc04e565d15834', // 高位换向再挡
]);

// A missing title from an installed set may have been deleted deliberately.
const additions = new Map([
  ['侧翼抬挡 · 左翼绕回弧顶三分', 7],
  ['小挡大 · 后卫拆到右弧三分', 7],
  ['顺下牵制 · 左角提到四十五度三分', 7],
  ['挡拆接外掩护 · 右角空位三分', 7],
  ['短拆回做 · 右侧下沉三分', 7],
  ['双高错位挡 · 右弧连挡急停三分', 7],
  ['边线夹击 · 中锋外拆左弧三分', 7],
  ['底线封边 · 左底角运投三分', 7],
  ['挡拆再分 · 右翼多传一次三分', 7],
  ['交叉换位 · 二号接挡反拉三分', 7],
  ['底角上提 · 右侧下掩护三分', 4],
  ['外背掩护 · 右底角漂移三分', 4],
  ['空侧挡拆 · 左弧急停三分', 4],
  ['挡后外弹 · 左翼大个三分', 4],
  ['传切换位 · 掩护人回弹三分', 4],
  ['底线横挡 · 穿篮下左角三分', 4],
  ['先挡掩护人 · 右翼运投三分', 4],
  ['短顺下策应 · 弱侧上提三分', 4],
  ['低位分切 · 掩护后绕出三分', 3],
  ['传球再跑 · 右底角回传三分', 3],
  ['幽灵掩护 · 假挡外拆三分', 3],
  ['假手递手 · 晃飞补防侧移三分', 3],
  ['电梯门双掩护 · 弧顶三分', 1],
  ['底线突破 · 锤子掩护底角三分', 1],
  ['挡后再掩护 · 内线外弹三分', 1],
  ['高位换向再挡 · 持球干拔三分', 1],
]);

export const practicePackVersion = 7;

export async function updatePracticePack(saved, pack, previousVersion = 0) {
  if (previousVersion >= practicePackVersion) return saved;
  const byTitle = new Map(pack.map(play => [play.title, play]));
  const updated = await Promise.all(saved.map(async play => {
    const next = byTitle.get(play.title);
    if (!next) return play;
    const data = new TextEncoder().encode(JSON.stringify(play));
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    return originals.has(hex) ? next : play;
  }));
  const existing = new Set(saved.map(item => item.title));
  const added = [];
  for (const [title, version] of additions) {
    if (version > previousVersion && !existing.has(title) && byTitle.has(title)) added.push(byTitle.get(title));
  }
  return [...added, ...updated];
}
