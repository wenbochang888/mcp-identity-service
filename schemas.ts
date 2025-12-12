import { z } from "zod";

/**
 * 生成身份证号的输入参数 Schema
 */
export const GenerateIdCardSchema = z.object({
  name: z.string().describe("姓名（用于生成身份证号）"),
  startYear: z.number().min(1900).max(2020).optional().describe("出生年份起始范围（默认1970）"),
  endYear: z.number().min(1900).max(2020).optional().describe("出生年份结束范围（默认2010）"),
  areaCode: z.string().length(6).optional().describe("指定行政区划代码（6位数字，可选）"),
}).refine(
  (data) => !data.startYear || !data.endYear || data.startYear <= data.endYear,
  {
    message: "startYear 必须小于或等于 endYear",
  }
);

/**
 * 验证身份证号的输入参数 Schema
 */
export const ValidateIdCardSchema = z.object({
  idCard: z.string().length(18).describe("18位中国身份证号"),
});

/**
 * 解析身份证号的输入参数 Schema
 */
export const ParseIdCardSchema = z.object({
  idCard: z.string().length(18).describe("18位中国身份证号"),
});

/**
 * 三要素生成（无输入）
 */
export const GetThreeElementsSchema = z.object({}).describe("生成姓名、身份证号、手机号");

/**
 * 四要素生成（无输入）
 */
export const GetFourElementsSchema = z.object({}).describe("生成姓名、身份证号、手机号、银行卡号");

/**
 * 身份证号生成结果 Schema
 */
export const IdCardResultSchema = z.object({
  name: z.string(),
  idCard: z.string().length(18),
  areaCode: z.string(),
  birthDate: z.string(),
  age: z.number(),
  gender: z.enum(['male', 'female']),
});

/**
 * 验证结果 Schema
 */
export const ValidationResultSchema = z.object({
  valid: z.boolean(),
  idCard: z.string(),
  message: z.string().optional(),
});

/**
 * 解析结果 Schema
 */
export const ParseResultSchema = z.object({
  valid: z.boolean(),
  idCard: z.string(),
  areaCode: z.string().optional(),
  birthDate: z.string().optional(),
  age: z.number().optional(),
  gender: z.enum(['male', 'female']).optional(),
  checkCode: z.string().optional(),
});

// 导出类型
export type GenerateIdCardInput = z.infer<typeof GenerateIdCardSchema>;
export type ValidateIdCardInput = z.infer<typeof ValidateIdCardSchema>;
export type ParseIdCardInput = z.infer<typeof ParseIdCardSchema>;
export type GetThreeElementsInput = z.infer<typeof GetThreeElementsSchema>;
export type GetFourElementsInput = z.infer<typeof GetFourElementsSchema>;
export type IdCardResult = z.infer<typeof IdCardResultSchema>;
export type ValidationResult = z.infer<typeof ValidationResultSchema>;
export type ParseResult = z.infer<typeof ParseResultSchema>;

