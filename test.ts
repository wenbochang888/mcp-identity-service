/**
 * 测试身份证号生成器
 */

import { generateIdCard, validateIdCard, parseIdCard } from "./idCardGenerator.js";

console.log("=".repeat(60));
console.log("中国身份证号生成器测试");
console.log("=".repeat(60));

// 测试1: 生成身份证号
console.log("\n【测试1】生成身份证号:");
const testNames = ["张三", "李四", "王五", "赵六", "孙七"];

testNames.forEach((name) => {
  const idCard = generateIdCard(name);
  const info = parseIdCard(idCard);
  console.log(`\n姓名: ${name}`);
  console.log(`身份证号: ${idCard}`);
  console.log(`行政区划: ${info.areaCode}`);
  console.log(`出生日期: ${info.birthDate}`);
  console.log(`年龄: ${info.age}岁`);
  console.log(`性别: ${info.gender === 'male' ? '男' : '女'}`);
  console.log(`校验码: ${info.checkCode}`);
  console.log(`验证结果: ${validateIdCard(idCard) ? '✅ 合法' : '❌ 不合法'}`);
});

// 测试2: 指定年份范围
console.log("\n" + "=".repeat(60));
console.log("【测试2】指定年份范围 (1990-2000):");
const idCard1990s = generateIdCard("陈八", { startYear: 1990, endYear: 2000 });
const info1990s = parseIdCard(idCard1990s);
console.log(`身份证号: ${idCard1990s}`);
console.log(`出生日期: ${info1990s.birthDate}`);
console.log(`年龄: ${info1990s.age}岁`);

// 测试3: 指定行政区划代码
console.log("\n" + "=".repeat(60));
console.log("【测试3】指定北京市区划代码 (110000):");
const idCardBeijing = generateIdCard("周九", { areaCode: "110000" });
const infoBeijing = parseIdCard(idCardBeijing);
console.log(`身份证号: ${idCardBeijing}`);
console.log(`行政区划: ${infoBeijing.areaCode} (北京市)`);

// 测试4: 验证已知的身份证号
console.log("\n" + "=".repeat(60));
console.log("【测试4】验证身份证号:");

const testCases = [
  { idCard: "11010519491231002X", expected: true, desc: "合法身份证号" },
  { idCard: "110105194912310020", expected: false, desc: "错误的校验码" },
  { idCard: "12345678901234567X", expected: false, desc: "随机数字" },
];

testCases.forEach(({ idCard, expected, desc }) => {
  const isValid = validateIdCard(idCard);
  const symbol = isValid === expected ? "✅" : "❌";
  console.log(`${symbol} ${desc}: ${idCard} - ${isValid ? "合法" : "不合法"}`);
});

// 测试5: 解析身份证号
console.log("\n" + "=".repeat(60));
console.log("【测试5】解析身份证号:");
const sampleIdCard = generateIdCard("测试用户");
const parsedInfo = parseIdCard(sampleIdCard);
console.log(`身份证号: ${sampleIdCard}`);
console.log(`解析结果:`);
console.log(JSON.stringify(parsedInfo, null, 2));

// 测试6: 批量生成测试
console.log("\n" + "=".repeat(60));
console.log("【测试6】批量生成100个身份证号验证:");
let successCount = 0;
for (let i = 0; i < 100; i++) {
  const idCard = generateIdCard(`测试${i}`);
  if (validateIdCard(idCard)) {
    successCount++;
  }
}
console.log(`生成100个身份证号，合法数量: ${successCount}/100`);
console.log(successCount === 100 ? "✅ 全部通过" : "❌ 存在不合法身份证号");

console.log("\n" + "=".repeat(60));
console.log("测试完成！");
console.log("=".repeat(60));

