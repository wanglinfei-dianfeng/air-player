// 修复城市ID重复问题的脚本
const fs = require('fs');

const content = fs.readFileSync('src/constants/chinaCities.ts', 'utf-8');

// 提取所有城市数据
const cityRegex = /{\s*id: '([^']+)',\s*name: '([^']+)',\s*province: '([^']+)'/g;
const cities = [];
let match;

while ((match = cityRegex.exec(content)) !== null) {
  cities.push({
    oldId: match[1],
    name: match[2],
    province: match[3]
  });
}

// 统计重复ID
const idCounts = {};
cities.forEach(c => {
  idCounts[c.oldId] = (idCounts[c.oldId] || 0) + 1;
});

const duplicateIds = Object.entries(idCounts).filter(([id, count]) => count > 1);
console.log('重复的ID数量:', duplicateIds.length);
console.log('重复的ID:', duplicateIds.map(([id, count]) => `${id}(${count})`).join(', '));

// 生成新ID的函数
function generateUniqueId(city, index) {
  // 使用省份拼音首字母 + 城市名拼音首字母
  const provincePinyin = {
    '北京': 'bj', '天津': 'tj', '河北': 'hb', '山西': 'sx', '内蒙古': 'nm',
    '辽宁': 'ln', '吉林': 'jl', '黑龙江': 'hlj', '上海': 'sh', '江苏': 'js',
    '浙江': 'zj', '安徽': 'ah', '福建': 'fj', '江西': 'jx', '山东': 'sd',
    '河南': 'hn', '湖北': 'hb', '湖南': 'hun', '广东': 'gd', '广西': 'gx',
    '海南': 'hain', '重庆': 'cq', '四川': 'sc', '贵州': 'gz', '云南': 'yn',
    '西藏': 'xz', '陕西': 'sax', '甘肃': 'gs', '青海': 'qh', '宁夏': 'nx',
    '新疆': 'xj', '香港': 'hk', '澳门': 'am', '台湾': 'tw'
  };
  
  const cityPinyin = {
    '北京': 'bjs', '天津': 'tjs', '石家庄': 'sjz', '唐山': 'ts', '秦皇岛': 'qhd',
    '邯郸': 'hd', '邢台': 'xt', '保定': 'bd', '张家口': 'zjk', '承德': 'cd',
    '沧州': 'cz', '廊坊': 'lf', '衡水': 'hs', '太原': 'tyn', '大同': 'dt',
    '阳泉': 'yq', '长治': 'czhi', '晋城': 'jc', '朔州': 'sz', '晋中': 'jz',
    '运城': 'yz', '忻州': 'xz', '临汾': 'lf', '吕梁': 'll'
  };
  
  const provCode = provincePinyin[city.province] || city.province.substring(0, 2).toLowerCase();
  const cityCode = cityPinyin[city.name] || city.name.substring(0, 3).toLowerCase();
  
  return `city-${provCode}-${cityCode}${index > 0 ? '-' + index : ''}`;
}

// 为重复ID的城市生成新ID
const idMap = {};
const seenIds = {};

cities.forEach(c => {
  if (idCounts[c.oldId] > 1) {
    // 这个ID重复了，需要生成新ID
    let newIndex = seenIds[c.oldId] || 0;
    let newId = generateUniqueId(c, newIndex);
    while (idMap[newId]) {
      newIndex++;
      newId = generateUniqueId(c, newIndex);
    }
    idMap[c.oldId] = idMap[c.oldId] || [];
    idMap[c.oldId].push({ oldId: c.oldId, newId, name: c.name });
    seenIds[c.oldId] = newIndex + 1;
  }
});

console.log('\n建议的新ID映射:');
Object.entries(idMap).slice(0, 10).forEach(([oldId, mappings]) => {
  console.log(`${oldId} ->`);
  mappings.forEach(m => console.log(`  ${m.name}: ${m.newId}`));
});
