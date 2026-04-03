const fs = require('fs');
const path = require('path');

// 省份拼音缩写映射
const provinceAbbr = {
  '北京': 'bj', '天津': 'tj', '河北': 'he', '山西': 'sx', '内蒙古': 'nm',
  '辽宁': 'ln', '吉林': 'jl', '黑龙江': 'hl', '上海': 'sh', '江苏': 'js',
  '浙江': 'zj', '安徽': 'ah', '福建': 'fj', '江西': 'jx', '山东': 'sd',
  '河南': 'hn', '湖北': 'hb', '湖南': 'hun', '广东': 'gd', '广西': 'gx',
  '海南': 'hai', '重庆': 'cq', '四川': 'sc', '贵州': 'gz', '云南': 'yn',
  '西藏': 'xz', '陕西': 'sax', '甘肃': 'gs', '青海': 'qh', '宁夏': 'nx',
  '新疆': 'xj', '香港': 'hk', '澳门': 'am', '台湾': 'tw'
};

// 城市名拼音缩写映射（常见城市）
const cityAbbr = {
  '北京': 'bjs', '上海': 'shh', '天津': 'tjj', '重庆': 'cqh',
  '石家庄': 'sjz', '唐山': 'ts', '秦皇岛': 'qhd', '邯郸': 'hd', '邢台': 'xt', '保定': 'bd',
  '张家口': 'zjk', '承德': 'cd', '沧州': 'cz', '廊坊': 'lf', '衡水': 'hs',
  '太原': 'tyn', '大同': 'dt', '阳泉': 'yq', '长治': 'czhi', '晋城': 'jc', '朔州': 'sz',
  '晋中': 'jz', '运城': 'yc', '忻州': 'xz', '临汾': 'lf', '吕梁': 'll',
  '呼和浩特': 'hhht', '包头': 'bt', '乌海': 'wh', '赤峰': 'cf', '通辽': 'tl',
  '鄂尔多斯': 'eds', '呼伦贝尔': 'hlb', '巴彦淖尔': 'byn', '乌兰察布': 'wlcb',
  '沈阳': 'sy', '大连': 'dl', '鞍山': 'as', '抚顺': 'fs', '本溪': 'bx',
  '丹东': 'dd', '锦州': 'jz', '营口': 'yk', '阜新': 'fx', '辽阳': 'ly', '盘锦': 'pj',
  '铁岭': 'tl', '朝阳': 'cy', '葫芦岛': 'hld',
  '长春': 'cc', '吉林': 'jl', '四平': 'sp', '辽源': 'ly', '通化': 'th',
  '白山': 'bs', '松原': 'sy', '白城': 'bc', '延边': 'yb',
  '哈尔滨': 'heb', '齐齐哈尔': 'qqhe', '鸡西': 'jx', '鹤岗': 'hg', '双鸭山': 'sys',
  '大庆': 'dq', '伊春': 'yc', '佳木斯': 'jms', '七台河': 'qth', '牡丹江': 'mdj',
  '黑河': 'hh', '绥化': 'sh', '大兴安岭': 'dxal',
  '南京': 'nj', '无锡': 'wx', '徐州': 'xz', '常州': 'cz', '苏州': 'sz',
  '南通': 'nt', '连云港': 'lyg', '淮安': 'ha', '盐城': 'yc', '扬州': 'yz',
  '镇江': 'zj', '泰州': 'tz', '宿迁': 'sq',
  '杭州': 'hz', '宁波': 'nb', '温州': 'wz', '嘉兴': 'jx', '湖州': 'huz',
  '绍兴': 'sx', '金华': 'jh', '衢州': 'qz', '舟山': 'zs', '台州': 'tzh',
  '丽水': 'ls', '合肥': 'hf', '芜湖': 'wh', '蚌埠': 'bb', '淮南': 'hn',
  '马鞍山': 'mas', '淮北': 'hb', '铜陵': 'tl', '安庆': 'aq', '黄山': 'hs',
  '滁州': 'chuz', '阜阳': 'fy', '宿州': 'suz', '六安': 'la', '亳州': 'boz',
  '池州': 'chiz', '宣城': 'xc',
  '福州': 'fz', '厦门': 'xm', '莆田': 'pt', '三明': 'sm', '泉州': 'qz',
  '漳州': 'zz', '南平': 'np', '龙岩': 'ly', '宁德': 'nd',
  '南昌': 'nc', '景德镇': 'jdz', '萍乡': 'px', '九江': 'jj', '新余': 'xy',
  '鹰潭': 'yt', '赣州': 'gz', '吉安': 'ja', '宜春': 'yc', '抚州': 'fuz',
  '上饶': 'sr',
  '济南': 'jn', '青岛': 'qd', '淄博': 'zb', '枣庄': 'zz', '东营': 'dy',
  '烟台': 'yt', '潍坊': 'wf', '济宁': 'jining', '泰安': 'ta', '威海': 'wh',
  '日照': 'rz', '临沂': 'ly', '德州': 'dz', '聊城': 'lc', '滨州': 'bz',
  '菏泽': 'heze',
  '郑州': 'zz', '开封': 'kf', '洛阳': 'ly', '平顶山': 'pds', '安阳': 'ay',
  '鹤壁': 'hbi', '新乡': 'xx', '焦作': 'jz', '濮阳': 'py', '许昌': 'xc',
  '漯河': 'lh', '三门峡': 'smx', '南阳': 'ny', '商丘': 'sq', '信阳': 'xy',
  '周口': 'zk', '驻马店': 'zmd',
  '武汉': 'wh', '黄石': 'hs', '十堰': 'sy', '宜昌': 'yc', '襄阳': 'xy',
  '鄂州': 'ez', '荆门': 'jm', '孝感': 'xg', '荆州': 'jingz', '黄冈': 'hg',
  '咸宁': 'xn', '随州': 'suiz', '恩施': 'es',
  '长沙': 'cs', '株洲': 'zz', '湘潭': 'xt', '衡阳': 'hy', '邵阳': 'sy',
  '岳阳': 'yy', '常德': 'cd', '张家界': 'zjj', '益阳': 'yiy', '郴州': 'chenz',
  '永州': 'yz', '怀化': 'hh', '娄底': 'ld', '湘西': 'xx',
  '广州': 'gz', '韶关': 'sg', '深圳': 'sz', '珠海': 'zh', '汕头': 'st',
  '佛山': 'fs', '江门': 'jm', '湛江': 'zj', '茂名': 'mm', '肇庆': 'zq',
  '惠州': 'hz', '梅州': 'mz', '汕尾': 'sw', '河源': 'hy', '阳江': 'yj',
  '清远': 'qy', '东莞': 'dg', '中山': 'zs', '潮州': 'chaoz', '揭阳': 'jy',
  '云浮': 'yf',
  '南宁': 'nn', '柳州': 'lz', '桂林': 'gl', '梧州': 'wz', '北海': 'bh',
  '防城港': 'fcg', '钦州': 'qz', '贵港': 'gg', '玉林': 'yl', '百色': 'bs',
  '贺州': 'hezh', '河池': 'hc', '来宾': 'lb', '崇左': 'chongz',
  '海口': 'hk', '三亚': 'sy', '三沙': 'ss', '儋州': 'dz',
  '成都': 'cd', '自贡': 'zg', '攀枝花': 'pzh', '泸州': 'lz', '德阳': 'dy',
  '绵阳': 'my', '广元': 'gy', '遂宁': 'sn', '内江': 'nj', '乐山': 'ls',
  '南充': 'nc', '眉山': 'ms', '宜宾': 'yb', '广安': 'ga', '达州': 'daz',
  '雅安': 'ya', '巴中': 'bz', '资阳': 'zy', '阿坝': 'ab', '甘孜': 'gz',
  '凉山': 'liang',
  '贵阳': 'gy', '六盘水': 'lps', '遵义': 'zy', '安顺': 'as', '毕节': 'bj',
  '铜仁': 'tr', '黔西南': 'qxn', '黔东南': 'qdn', '黔南': 'qn',
  '昆明': 'km', '曲靖': 'qj', '玉溪': 'yx', '保山': 'bs', '昭通': 'zt',
  '丽江': 'lj', '普洱': 'pe', '临沧': 'lc', '楚雄': 'cx', '红河': 'hh',
  '文山': 'ws', '西双版纳': 'xsbn', '大理': 'dl', '德宏': 'dh', '怒江': 'nj',
  '迪庆': 'dq',
  '拉萨': 'ls', '日喀则': 'rkz', '昌都': 'cd', '林芝': 'lz', '山南': 'sn',
  '那曲': 'nq', '阿里': 'al',
  '西安': 'xa', '铜川': 'tc', '宝鸡': 'bj', '咸阳': 'xy', '渭南': 'wn',
  '延安': 'ya', '汉中': 'hz', '榆林': 'yl', '安康': 'ak', '商洛': 'sl',
  '兰州': 'lz', '嘉峪关': 'jyg', '金昌': 'jc', '白银': 'by', '天水': 'ts',
  '武威': 'ww', '张掖': 'zy', '平凉': 'pl', '酒泉': 'jq', '庆阳': 'qy',
  '定西': 'dx', '陇南': 'ln',
  '西宁': 'xn', '海东': 'hd', '海北': 'hb', '黄南': 'hn', '海南': 'hain',
  '果洛': 'gl', '玉树': 'ys', '海西': 'hx',
  '银川': 'yc', '石嘴山': 'szs', '吴忠': 'wz', '固原': 'gy', '中卫': 'zw',
  '乌鲁木齐': 'wlmq', '克拉玛依': 'klmy', '吐鲁番': 'tlf', '哈密': 'hm',
  '昌吉': 'cji', '博尔塔拉': 'bet', '巴音郭楞': 'bygl', '阿克苏': 'aks',
  '克孜勒苏': 'kzls', '喀什': 'ks', '和田': 'ht', '伊犁': 'yl', '塔城': 'tc',
  '阿勒泰': 'alt',
  '香港': 'hk', '澳门': 'am', '台北': 'tb', '高雄': 'gx', '台中': 'tzh',
  '台南': 'tn', '新北': 'xb', '桃园': 'ty', '新竹': 'xz', '基隆': 'jl',
  '嘉义': 'jy', '花莲': 'hl', '宜兰': 'yl', '屏东': 'pd', '彰化': 'zh',
  '云林': 'yunl', '南投': 'nt', '台东': 'td', '澎湖': 'ph', '金门': 'jm',
  '马祖': 'mz'
};

// 生成唯一ID
function generateCityId(name, province) {
  const provCode = provinceAbbr[province] || province.substring(0, 2).toLowerCase();
  const cityCode = cityAbbr[name] || name.substring(0, 2).toLowerCase();
  return `city-${provCode}-${cityCode}`;
}

// 读取文件
const filePath = path.join(__dirname, '../src/constants/chinaCities.ts');
let content = fs.readFileSync(filePath, 'utf-8');

// 提取城市数据块
const cityBlockRegex = /{\s*id: '([^']+)',\s*name: '([^']+)',\s*province: '([^']+)'/g;

// 收集所有需要替换的内容
const replacements = [];
let match;

while ((match = cityBlockRegex.exec(content)) !== null) {
  const oldId = match[1];
  const name = match[2];
  const province = match[3];
  const newId = generateCityId(name, province);
  
  if (oldId !== newId) {
    replacements.push({
      oldId,
      newId,
      name,
      province,
      start: match.index,
      end: match.index + match[0].length,
      oldStr: match[0]
    });
  }
}

// 从后往前替换，避免索引变化
replacements.reverse().forEach(r => {
  const newStr = r.oldStr.replace(`id: '${r.oldId}'`, `id: '${r.newId}'`);
  content = content.substring(0, r.start) + newStr + content.substring(r.end);
});

// 写回文件
fs.writeFileSync(filePath, content);

console.log(`已修复 ${replacements.length} 个城市ID`);
console.log('\n示例修复:');
replacements.slice(0, 10).reverse().forEach(r => {
  console.log(`  ${r.name}(${r.province}): ${r.oldId} -> ${r.newId}`);
});
