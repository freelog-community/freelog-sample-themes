import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, loadOnline, decodePlay, access } from '../src/online.js';
import { createPlay } from '../src/model.js';
import { playFile } from '../src/export-play.js';
import { introButton, introContent } from '../src/view.js';

const response = data => ({ data:{ errCode:0, data } });
const exhibit = (id, type = 'JSON', articleType = 1) => ({
  exhibitId:id, exhibitTitle:id, onlineStatus:1, articleInfo:{ resourceType:['数据',type], articleType },
});
const available = ids => response(ids.split(',').map(exhibitId => ({ exhibitId, isAuth:true })));
const signal = new AbortController().signal;

test('发现展示演示作品集，合集内只保留战术演示和 JSON', async () => {
  const group = exhibit('挡跑战术集', '演示作品集', 2);
  group.exhibitSubjectType = 5;
  group.articleInfo.resourceType = ['演示', '演示作品集'];
  const sdk = {
    getExhibitListByPage:() => response([group]),
    getCollectionSubListByPage:() => response([
      { itemId:'play', articleInfo:{ resourceType:['演示','体育战术演示'] } },
      { itemId:'other', articleInfo:{ resourceType:['演示','幻灯片'] } },
      { itemId:'json', articleInfo:{ resourceType:'JSON' } },
    ]),
  };
  const [parent] = await catalog(sdk);
  assert.equal(parent.collection, true);
  assert.deepEqual((await catalog(sdk, { parent })).map(item => item.itemId), ['play','json']);
});

test('发现和已签约列表优先用展品封面与简介，跳过占位图和无效地址', async () => {
  const item = exhibit('a');
  item.exhibitIntro = '  挡跑战术  ';
  item.coverImages = ['//static.testfreelog.com/static/default_cover.png', '//cdn.example.com/a.png'];
  item.articleInfo.intro = '资源简介';
  item.articleInfo.coverImages = ['https://cdn.example.com/b.png'];
  const sdk = {
    getSignStatistics:() => response([{ subjectId:'a' }]),
    getExhibitListByPage:() => response([item]),
    getExhibitAuthStatus:available,
  };
  for (const signed of [true, false]) {
    const [a] = await catalog(sdk, { signed });
    assert.equal(a.cover,'https://cdn.example.com/a.png');
    assert.equal(a.intro,'挡跑战术');
  }
  item.coverImages = ['javascript:bad()'];
  item.exhibitIntro = ' ';
  const [fallback] = await catalog(sdk);
  assert.equal(fallback.cover,'https://cdn.example.com/b.png');
  assert.equal(fallback.intro,'资源简介');
});

test('仅批量补齐缺失的展示字段，详情异常时仍可使用列表', async () => {
  const calls = [];
  const sdk = {
    getExhibitListByPage:() => response([
      { ...exhibit('a'), exhibitIntro:'原简介', coverImages:['https://cdn.example.com/a'] },
      { ...exhibit('b'), exhibitIntro:'简介' }, exhibit('c'),
    ]),
    getExhibitListById({exhibitIds}) {
      calls.push(exhibitIds);
      return response([{exhibitId:'c', exhibitIntro:'详细说明'},
        {exhibitId:'b', exhibitIntro:'其他',coverImages:['//cdn.example.com/b']}]);
    },
    getExhibitAuthStatus:available,
  };
  const [,b,c] = await catalog(sdk);
  assert.deepEqual(calls,['b,c']);
  assert.equal(b.intro,'简介');
  assert.equal(b.cover,'https://cdn.example.com/b');
  assert.equal(c.intro,'详细说明');
  sdk.getExhibitListById = () => { throw Error('超时'); };
  const empty = (await catalog(sdk))[2];
  assert.equal(empty.access,'ready');
  assert.equal(empty.cover,'');
  assert.equal(introButton(empty, 2),'');
});

test('合集摘要无需授权，播放单品时可查看合集全文，简介中的标签按文本显示', async () => {
  const parent = {id:'g', title:'三分', collection:true, intro:'挡拆\n跑位', cover:'https://cdn.example.com/g'};
  const sdk = {
    getCollectionSubListByPage:() => response([
      { itemId:'1', itemTitle:'左翼',articleInfo:{ resourceType:'json' } },
      { itemId:'2', itemTitle:'右翼',itemIntro:'<img onerror="x">',articleInfo:{ resourceType:'json' } },
    ]),
    getCollectionSubAuthStatus:() => response([{itemId:'1',isAuth:false}]),
  };
  const [one,two] = await catalog(sdk, {parent});
  assert.equal(one.access,'locked');
  assert.equal(one.cover,parent.cover);
  assert.equal(introButton(one,0),'');
  assert.match(introButton(one),/合集简介/);
  assert.match(introButton(two,1),/data-intro="1"/);
  assert.match(introContent(two),/挡拆\n跑位/);
  assert.match(introContent(two),/&lt;img onerror=&quot;x&quot;&gt;/);
});

test('发现按原始页长翻页，过滤非 JSON 和下架展品，识别战术合集', async () => {
  const calls = [];
  const sdk = {
    getExhibitListByPage({skip,onlineStatus}) {
      assert.equal(onlineStatus,1);
      calls.push(skip);
      return response({ totalItem:4, dataList:skip
        ? [exhibit('solo','json'),exhibit('group','JSON',3)]
        : [exhibit('image','图片'),{ ...exhibit('hidden'), onlineStatus:0 }] });
    },
    getExhibitAuthStatus:available,
  };
  const all = await catalog(sdk);
  assert.deepEqual(calls,[0,2]);
  assert.deepEqual(all.map(it => [it.id,it.collection,it.access]),[['solo',false,'ready'],['group',true,'ready']]);
});

test('保留混合合集，过滤明确标识为其他类型的合集', async () => {
  const images = exhibit('photos','照片',2);
  images.articleInfo.resourceType = ['合集','图片','照片'];
  const sdk = {
    getExhibitListByPage:() => response([images, exhibit('mix','混合合集',3)]),
    getExhibitAuthStatus:available,
  };
  assert.deepEqual((await catalog(sdk)).map(it => it.id),['mix']);
});

test('线上战术库按签约记录筛选，保留已签约但缺少授权的展品', async () => {
  const sdk = {
    getSignStatistics:() => response([{ subjectId:'a' },{ subjectId:'c' }]),
    getExhibitListByPage:() => response([exhibit('a'),exhibit('b'),exhibit('c','图片')]),
    getExhibitAuthStatus:ids => {
      assert.equal(ids,'a');
      return response([{ exhibitId:'a', isAuth:false, defaulterIdentityType:4 }]);
    },
  };
  const list = await catalog(sdk,{ signed:true });
  assert.deepEqual(list.map(it => [it.id,it.access]),[['a','locked']]);
});

test('发现签约后统计遗漏合集时，按当前用户的展品合约补入线上战术库', async () => {
  const group = { ...exhibit('group','json',2), exhibitSubjectType:5 };
  const contract = { subjectId:'group', subjectType:5, licenseeIdentityType:3, licenseeId:'51', status:0 };
  let contracts = [];
  const sdk = {
    getCurrentUser:() => ({ userId:51 }),
    getSignStatistics:() => response([]),
    getExhibitListByPage:() => response([group]),
    getExhibitById(id, params) {
      assert.equal(id,'group');
      assert.deepEqual(params,{ isLoadContract:1 });
      return response({ ...group, contracts });
    },
    getExhibitAuthStatus:available,
  };
  assert.equal((await catalog(sdk))[0].access,'ready');
  assert.deepEqual(await catalog(sdk,{ signed:true }),[]);
  contracts = [contract];
  const list = await catalog(sdk,{ signed:true });
  assert.deepEqual(list.map(i => [i.id,i.collection,i.access]),[['group',true,'ready']]);
  sdk.getCurrentUser = () => ({ userId:52 });
  assert.deepEqual(await catalog(sdk,{ signed:true }),[]);
});

test('仅补查统计未列出的战术，排除其他主体、已终止及不匹配的合约', async () => {
  const calls = [];
  const contract = { subjectId:'b', licenseeId:'51', licenseeIdentityType:3, status:0 };
  const sdk = {
    getCurrentUser:() => ({ userId:51 }),
    getSignStatistics:() => response([{ subjectId:'a' }]),
    getExhibitListByPage:() => response([exhibit('a'),exhibit('b'),exhibit('c','图片'),exhibit('d')]),
    getExhibitById(id) {
      calls.push(id);
      if (id === 'd') throw Error('请求失败');
      return response({ contracts:[{ ...contract, licenseeIdentityType:2 },
        { ...contract, status:1 },{ ...contract, subjectId:'other' }] });
    },
    getExhibitAuthStatus:available,
  };
  assert.deepEqual((await catalog(sdk,{ signed:true })).map(i => i.id),['a']);
  assert.deepEqual(calls,['b','d']);
  sdk.getSignStatistics = () => response([]);
  await assert.rejects(catalog(sdk,{ signed:true }),/无法确认展品签约状态/);
});

test('播放前复查授权，缺失、过期或上游无授权时都不获取文件', async () => {
  for (const [status, state] of [[{},'unknown'],[{isAuth:false},'locked'],[{isAuth:true,defaulterIdentityType:2},'unavailable']]) {
    const sdk = {
      getExhibitAuthStatus:() => response([{ exhibitId:'a', ...status }]),
      getExhibitFileStream:assert.fail,
    };
    assert.deepEqual(await loadOnline(sdk,{ id:'a',access:'ready' },signal),{state});
  }
  assert.equal(access(null),'unknown');
  assert.equal(access({defaulterIdentityType:0}),'ready');
});

test('合集仅列出 JSON 单品，按单品授权并读取对应的文件流', async () => {
  const example = createPlay(true);
  let authorized = false;
  let files = 0;
  const sdk = {
    getCollectionSubListByPage:() => response([
      { itemId:'1', itemTitle:'底线球', articleInfo:{ resourceType:'json' } },
      { itemId:'2', articleInfo:{ resourceType:['图片'] } },
    ]),
    getCollectionSubAuthStatus(id, options) {
      assert.equal(id,'group');
      assert.equal(options.itemIds,'1');
      return response([{ itemId:'1', isAuth:authorized }]);
    },
    getCollectionSubFileStream(id, {itemId}) {
      assert.equal(id,'group');
      assert.equal(itemId,'1');
      files++;
      return { data:playFile(example).blob };
    },
    getExhibitFileStream:assert.fail,
  };
  const list = await catalog(sdk,{ parent:{id:'group'} });
  assert.equal(list.length,1);
  assert.equal((await loadOnline(sdk,list[0],signal)).state,'locked');
  assert.equal(files,0);
  authorized = true;
  assert.deepEqual((await loadOnline(sdk,list[0],signal)).play,example);
  assert.equal(files,1);
});

test('支持战术板导出的文本和二进制 JSON，拒绝其他 JSON 和无效绘图参数',async () => {
  const play = createPlay(true);
  const sdk = { getExhibitAuthStatus:available, getExhibitFileStream:() => ({data:JSON.stringify(play)}) };
  assert.deepEqual((await loadOnline(sdk,{id:'a'},signal)).play,play);
  assert.deepEqual(await decodePlay(await playFile(play).blob.arrayBuffer()),play);
  for (const raw of ['bad','{}',null,{ title:'空', steps:[] }]) await assert.rejects(decodePlay(raw),/战术格式/);
  for (const invalid of [{ duration:0 },{ players:[] },{ ball:{owner:8} },{ lines:[{ type:'run', points:[[1,2],['x',3]] }] }]) {
    const broken = createPlay(true);
    Object.assign(broken.steps[0],invalid);
    await assert.rejects(decodePlay(broken),/战术格式/);
  }
});

test('离开观看模式后迟到的授权结果不能继续请求文件', async () => {
  const c = new AbortController();
  const sdk = { getExhibitAuthStatus:available, getExhibitFileStream:assert.fail };
  const pending = loadOnline(sdk,{id:'a'},c.signal);
  c.abort();
  await assert.rejects(pending,{name:'AbortError'});
});
