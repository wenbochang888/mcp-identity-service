/**
 * 中国身份证号生成器
 * 符合 GB 11643-1999 标准
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * 中国行政区划数据结构
 */
type ProvinceEntry = { code: string; name: string };
type CityEntry = { code: string; name: string; provinceCode: string };
type AreaEntry = { code: string; name: string; cityCode: string; provinceCode: string };

let provincesCache: ProvinceEntry[] | null = null;
let citiesCache: CityEntry[] | null = null;
let areasCache: AreaEntry[] | null = null;
let areaMapCache: Record<string, AreaEntry> | null = null;
let cityMapCache: Record<string, CityEntry> | null = null;
let provinceMapCache: Record<string, ProvinceEntry> | null = null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR_CANDIDATES = [
  // Bundled data with code (preferred, user无感知)
  path.resolve(__dirname, '..', 'data', 'china-division'),
  path.resolve(process.cwd(), 'data', 'china-division'),
  // Fallback to installed package
  path.resolve(__dirname, '..', 'node_modules', 'china-division', 'dist'),
  path.resolve(process.cwd(), 'node_modules', 'china-division', 'dist'),
];

function ensureDataPath(): string {
  for (const dir of DATA_DIR_CANDIDATES) {
    const provincesPath = path.join(dir, 'provinces.json');
    const citiesPath = path.join(dir, 'cities.json');
    const areasPath = path.join(dir, 'areas.json');
    if (fs.existsSync(provincesPath) && fs.existsSync(citiesPath) && fs.existsSync(areasPath)) {
      return dir;
    }
  }
  throw new Error('china-division data files not found. Please ensure data/china-division exists.');
}

function loadChinaDivision() {
  if (areasCache && citiesCache && provincesCache && areaMapCache && cityMapCache && provinceMapCache) {
    return;
  }
  const distDir = ensureDataPath();
  const provincesPath = path.join(distDir, 'provinces.json');
  const citiesPath = path.join(distDir, 'cities.json');
  const areasPath = path.join(distDir, 'areas.json');

  const provinces = JSON.parse(fs.readFileSync(provincesPath, 'utf-8')) as ProvinceEntry[];
  const cities = JSON.parse(fs.readFileSync(citiesPath, 'utf-8')) as CityEntry[];
  const areas = JSON.parse(fs.readFileSync(areasPath, 'utf-8')) as AreaEntry[];

  const areaMap: Record<string, AreaEntry> = {};
  const cityMap: Record<string, CityEntry> = {};
  const provinceMap: Record<string, ProvinceEntry> = {};

  areas.forEach((a) => (areaMap[a.code] = a));
  cities.forEach((c) => (cityMap[c.code] = c));
  provinces.forEach((p) => (provinceMap[p.code] = p));

  areasCache = areas;
  citiesCache = cities;
  provincesCache = provinces;
  areaMapCache = areaMap;
  cityMapCache = cityMap;
  provinceMapCache = provinceMap;
}

/**
 * 身份证校验码加权因子
 */
const WEIGHT_FACTORS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];

/**
 * 身份证校验码对应值
 */
const CHECK_CODES = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

/**
 * 随机选择一个元素
 */
function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * 生成随机整数（包含 min 和 max）
 */
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 数字补零（确保是两位数）
 */
function padZero(num: number): string {
  return num.toString().padStart(2, '0');
}

/**
 * 生成随机出生日期
 * @param startYear 起始年份（默认1970）
 * @param endYear 结束年份（默认2010）
 */
function generateBirthDate(startYear: number = 1970, endYear: number = 2010): string {
  const year = randomInt(startYear, endYear);
  const month = randomInt(1, 12);
  
  // 根据月份确定天数
  let maxDay = 31;
  if ([4, 6, 9, 11].includes(month)) {
    maxDay = 30;
  } else if (month === 2) {
    // 判断闰年
    maxDay = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0) ? 29 : 28;
  }
  
  const day = randomInt(1, maxDay);
  
  return `${year}${padZero(month)}${padZero(day)}`;
}

/**
 * 计算身份证校验码
 * @param idCard17 前17位身份证号
 */
function calculateCheckCode(idCard17: string): string {
  if (idCard17.length !== 17) {
    throw new Error('身份证号前17位长度不正确');
  }
  
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const digit = parseInt(idCard17[i], 10);
    if (isNaN(digit)) {
      throw new Error(`身份证号第${i + 1}位不是数字`);
    }
    sum += digit * WEIGHT_FACTORS[i];
  }
  
  const remainder = sum % 11;
  return CHECK_CODES[remainder];
}

/**
 * 验证身份证号是否合法
 * @param idCard 18位身份证号
 */
export function validateIdCard(idCard: string): boolean {
  if (idCard.length !== 18) {
    return false;
  }
  
  const idCard17 = idCard.substring(0, 17);
  const checkCode = idCard[17];
  
  try {
    const calculatedCheckCode = calculateCheckCode(idCard17);
    return checkCode.toUpperCase() === calculatedCheckCode;
  } catch (error) {
    return false;
  }
}

/**
 * 根据姓名生成中国身份证号
 * @param name 姓名（可选，用于生成随机种子）
 * @param options 配置选项
 */
export function generateIdCard(
  name: string = '',
  options: {
    startYear?: number;
    endYear?: number;
    areaCode?: string;
  } = {}
): string {
  const { startYear = 1970, endYear = 2010, areaCode } = options;
  loadChinaDivision();
  
  // 1. 生成或选择行政区划代码（前6位）——使用完整区县列表
  const area = (() => {
    if (areaCode) {
      if (areaMapCache?.[areaCode]) return areaCode;
      // 如果给的是市级或省级代码，尝试在对应辖区内随机挑选一个区县
      const cityPrefix = areaCode.slice(0, 4);
      const provincePrefix = areaCode.slice(0, 2);
      if (areasCache) {
        const cityCandidates = areasCache.filter((a) => a.code.startsWith(cityPrefix));
        if (cityCandidates.length) return randomChoice(cityCandidates).code;
        const provinceCandidates = areasCache.filter((a) => a.provinceCode === provincePrefix);
        if (provinceCandidates.length) return randomChoice(provinceCandidates).code;
      }
    }

    if (areasCache && areasCache.length > 0) {
      return randomChoice(areasCache).code;
    }
    // 如果加载失败，回退为北京东城区
    return '110101';
  })();
  
  // 2. 生成出生日期（中间8位）
  const birthDate = generateBirthDate(startYear, endYear);
  
  // 3. 生成顺序码（3位，001-999）
  const sequence = randomInt(1, 999).toString().padStart(3, '0');
  
  // 4. 组合前17位
  const idCard17 = `${area}${birthDate}${sequence}`;
  
  // 5. 计算校验码（最后1位）
  const checkCode = calculateCheckCode(idCard17);
  
  // 6. 返回完整的18位身份证号
  const fullIdCard = `${idCard17}${checkCode}`;
  
  // 验证生成的身份证号
  if (!validateIdCard(fullIdCard)) {
    throw new Error('生成的身份证号校验失败');
  }
  
  return fullIdCard;
}

/**
 * 解析身份证信息
 * @param idCard 18位身份证号
 */
export function parseIdCard(idCard: string): {
  valid: boolean;
  areaCode?: string;
  areaProvince?: string;
  areaCity?: string;
  areaDistrict?: string;
  areaName?: string;
  birthDate?: string;
  age?: number;
  gender?: 'male' | 'female';
  checkCode?: string;
} {
  if (!validateIdCard(idCard)) {
    return { valid: false };
  }
  
  const areaCode = idCard.substring(0, 6);
  const areaInfo = getAreaInfo(areaCode);
  const year = parseInt(idCard.substring(6, 10), 10);
  const month = parseInt(idCard.substring(10, 12), 10);
  const day = parseInt(idCard.substring(12, 14), 10);
  const birthDate = `${year}-${padZero(month)}-${padZero(day)}`;
  
  // 计算年龄
  const today = new Date();
  let age = today.getFullYear() - year;
  if (
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
  ) {
    age--;
  }
  
  // 判断性别（倒数第二位，奇数为男，偶数为女）
  const genderDigit = parseInt(idCard[16], 10);
  const gender = genderDigit % 2 === 1 ? 'male' : 'female';
  
  const checkCode = idCard[17];
  
  return {
    valid: true,
    areaCode,
    areaProvince: areaInfo.province,
    areaCity: areaInfo.city,
    areaDistrict: areaInfo.district,
    areaName: areaInfo.full,
    birthDate,
    age,
    gender,
    checkCode,
  };
}

/**
 * 常见省份代码映射（前两位）
 */
const PROVINCE_MAP: Record<string, string> = {
  '11': '北京市',
  '12': '天津市',
  '13': '河北省',
  '14': '山西省',
  '15': '内蒙古自治区',
  '21': '辽宁省',
  '22': '吉林省',
  '23': '黑龙江省',
  '31': '上海市',
  '32': '江苏省',
  '33': '浙江省',
  '34': '安徽省',
  '35': '福建省',
  '36': '江西省',
  '37': '山东省',
  '41': '河南省',
  '42': '湖北省',
  '43': '湖南省',
  '44': '广东省',
  '45': '广西壮族自治区',
  '46': '海南省',
  '50': '重庆市',
  '51': '四川省',
  '52': '贵州省',
  '53': '云南省',
  '54': '西藏自治区',
  '61': '陕西省',
  '62': '甘肃省',
  '63': '青海省',
  '64': '宁夏回族自治区',
  '65': '新疆维吾尔自治区',
};

/**
 * 依据 6 位行政区划简单推断省市区名称
 * 若缺少精确数据，则返回“未知市/区”
 */
function getAreaInfo(areaCode: string): {
  province: string;
  city: string;
  district: string;
  full: string;
} {
  loadChinaDivision();

  // 省级代码直接使用该省默认的首个城市区县
  if (areaCode.endsWith('0000') && provincesCache && citiesCache && areasCache) {
    const provinceCode = areaCode.slice(0, 2);
    const province = provinceMapCache?.[provinceCode];
    const city = citiesCache.find((c) => c.provinceCode === provinceCode);
    const area = areasCache.find((a) => a.provinceCode === provinceCode);
    if (province && city && area) {
      return {
        province: province.name,
        city: city.name,
        district: area.name,
        full: `${province.name}${city.name}${area.name}`,
      };
    }
  }

  const exactArea = areaMapCache?.[areaCode];
  if (exactArea) {
    const province = provinceMapCache?.[exactArea.provinceCode];
    const city = cityMapCache?.[exactArea.cityCode];
    return {
      province: province ? province.name : '未知省份',
      city: city ? city.name : '未知市',
      district: exactArea.name,
      full: `${province ? province.name : ''}${city ? city.name : ''}${exactArea.name}`,
    };
  }

  const cityCode = areaCode.slice(0, 4);
  const exactCity = cityMapCache?.[cityCode];
  if (exactCity) {
    const province = provinceMapCache?.[exactCity.provinceCode];
    return {
      province: province ? province.name : '未知省份',
      city: exactCity.name,
      district: exactCity.name,
      full: `${province ? province.name : ''}${exactCity.name}`,
    };
  }

  const province = provinceMapCache?.[areaCode.slice(0, 2)];
  if (province) {
    return {
      province: province.name,
      city: '未知市',
      district: '未知区',
      full: `${province.name}未知市未知区`,
    };
  }

  return {
    province: '未知省份',
    city: '未知市',
    district: '未知区',
    full: '未知省份未知市未知区',
  };
}

/**
 * 对外暴露的行政区划解析
 */
export function resolveAreaInfo(areaCode: string): {
  province: string;
  city: string;
  district: string;
  full: string;
} {
  return getAreaInfo(areaCode);
}

/**
 * 常见姓氏与名字符号用于生成随机姓名
 */
const FAMILY_NAMES = [
  '赵','钱','孙','李','周','吴','郑','王','冯','陈','蒋','沈','韩','杨','朱','秦','许','何','吕','施','张','孔','曹','严','华','金','魏','陶','姜',
];

const GIVEN_NAME_CHARS = [
  '子','璇','淼','国','栋','夫','子','瑞','堂','甜','敏','尚','浩','曼','皓','晨','昊','轩','易','辰','益','帆','冉','瑾','春','昆','齐','杨','文','昊',
  '霖','涵','冰','枫','欣','宜','豪','慧','嘉','林','亦','菲','洁','佳','钰','玉','庆','一','鸣','语','晨','添','池','昊','泽','雅','晗','清','妍',
  '诗','悦','嘉','乐','天','赫','玥','傲','萌','若',
];

/**
 * 生成随机中文姓名
 */
export function randomChineseName(): string {
  const family = randomChoice(FAMILY_NAMES);
  const given = randomChoice(GIVEN_NAME_CHARS) + randomChoice(GIVEN_NAME_CHARS);
  return family + given;
}

/**
 * 常见手机号前缀
 */
const PHONE_PREFIXES = [
  '135','136','137','138','139','150','151','152','157','158','159','182','183','187','188','198',
  '130','131','132','155','156','186','181','189',
];

/**
 * 生成随机手机号（11位）
 */
export function randomPhone(): string {
  const prefix = randomChoice(PHONE_PREFIXES);
  let suffix = '';
  for (let i = 0; i < 11 - prefix.length; i++) {
    suffix += randomInt(0, 9).toString();
  }
  return prefix + suffix;
}

/**
 * 常见银行卡 BIN 列表
 */
const BANK_BINS = [
  '622202','622848','622700','622262','621661','622666','622622','622556','622588','622155',
  '622689','622630','622908','621717','622323','622309',
];

/**
 * 生成随机银行卡号（16~19位）
 */
export function randomBankCard(): string {
  const bin = randomChoice(BANK_BINS);
  const totalLength = randomInt(16, 19);
  let card = bin;
  while (card.length < totalLength) {
    card += randomInt(0, 9).toString();
  }
  return card;
}

/**
 * BIN 对应银行名
 */
const BANK_BIN_NAME_MAP: Record<string, string> = {
  '622202': '中国工商银行',
  '622848': '中国农业银行',
  '622700': '中国建设银行',
  '622262': '中国银行',
  '621661': '邮储银行',
  '622666': '民生银行',
  '622622': '交通银行',
  '622556': '招商银行',
  '622588': '招商银行',
  '622155': '建设银行',
  '622689': '光大银行',
  '622630': '华夏银行',
  '622908': '兴业银行',
  '621717': '中信银行',
  '622323': '中国工商银行',
  '622309': '中国工商银行',
};

function bankNameFromCard(card: string): string {
  const match = BANK_BINS.find((bin) => card.startsWith(bin));
  return match ? BANK_BIN_NAME_MAP[match] || '未知银行' : '未知银行';
}

/**
 * 三要素生成：姓名、身份证号、手机号
 */
export function getThreeElements(): { name: string; idCard: string; phone: string } {
  const name = randomChineseName();
  const idCard = generateIdCard(name);
  const phone = randomPhone();
  return { name, idCard, phone };
}

/**
 * 四要素生成：姓名、身份证号、手机号、银行卡号
 */
export function getFourElements(): { name: string; idCard: string; phone: string; bankCard: string; bankName: string } {
  const three = getThreeElements();
  const bankCard = randomBankCard();
  const bankName = bankNameFromCard(bankCard);
  return { ...three, bankCard, bankName };
}

