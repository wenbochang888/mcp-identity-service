#!/usr/bin/env node

/**
 * 中国身份证号生成 MCP 服务器
 * 提供身份证号生成、验证和解析功能
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { zodToJsonSchema } from "zod-to-json-schema";
import { generateIdCard, validateIdCard, parseIdCard, resolveAreaInfo } from "./idCardGenerator.js";
import {
  GenerateIdCardSchema,
  ValidateIdCardSchema,
  ParseIdCardSchema,
  GetThreeElementsSchema,
  GetFourElementsSchema,
} from "./schemas.js";
import { getThreeElements, getFourElements } from "./idCardGenerator.js";
import express, { Request, Response } from "express";

// 读取版本号
const SERVER_VERSION = "1.0.0";
const DEFAULT_PORT = Number(process.env.PORT || 6868);
const DEFAULT_HOST = process.env.HOST || "0.0.0.0";
const SSE_PATH = process.env.SSE_PATH || "/sse";
const SSE_POST_PATH = process.env.SSE_POST_PATH || "/messages";
const SSE_ALLOWED_HOSTS = (process.env.SSE_ALLOWED_HOSTS || "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);
const SSE_ALLOWED_ORIGINS = (process.env.SSE_ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
const SSE_DNS_PROTECTION =
  (process.env.SSE_DNS_PROTECTION || "true").toLowerCase() === "true";

/**
 * 简单日志函数，直接打印入参与出参
 */
function logToolCall(name: string, args: unknown, result: unknown) {
  try {
    console.error(
      `[tool] ${name} input=${JSON.stringify(args)} output=${JSON.stringify(result)}`
    );
  } catch (err) {
    console.error(`[tool] ${name} log failed`, err);
  }
}

/**
 * 创建新的 MCP Server，并注册所有工具处理器
 */
function createIdCardServer(): Server {
  const server = new Server(
    {
      name: "idno-service",
      version: SERVER_VERSION,
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  /**
   * 注册工具列表处理器
   */
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "generate_id_card",
          description: "根据姓名生成符合规范的中国18位身份证号码",
          inputSchema: zodToJsonSchema(GenerateIdCardSchema),
        },
        {
          name: "validate_id_card",
          description: "验证中国身份证号是否合法（校验码是否正确）",
          inputSchema: zodToJsonSchema(ValidateIdCardSchema),
        },
        {
          name: "parse_id_card",
          description: "解析身份证号，提取行政区划、出生日期、年龄、性别等信息",
          inputSchema: zodToJsonSchema(ParseIdCardSchema),
        },
        {
          name: "getThreeElements",
          description: "生成随机姓名 + 身份证号 + 手机号",
          inputSchema: zodToJsonSchema(GetThreeElementsSchema),
        },
        {
          name: "getFourElements",
          description: "生成随机姓名 + 身份证号 + 手机号 + 银行卡号",
          inputSchema: zodToJsonSchema(GetFourElementsSchema),
        },
      ],
    };
  });

  /**
   * 注册工具调用处理器
   */
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case "generate_id_card": {
          // 验证参数
          const validated = GenerateIdCardSchema.parse(args);
          const { name, startYear, endYear, areaCode } = validated;

          // 生成身份证号
          const idCard = generateIdCard(name, { startYear, endYear, areaCode });

          // 解析生成的身份证号信息
          const info = parseIdCard(idCard);

          const response = {
            success: true,
            name: name,
            idCard: idCard,
            info: {
              areaCode: info.areaCode,
              birthDate: info.birthDate,
              age: info.age,
              gender: info.gender === "male" ? "男" : "女",
            },
            message: `已为 ${name} 生成身份证号: ${idCard}`,
          };

          logToolCall("generate_id_card", validated, response);

          // 返回结果
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(response, null, 2),
              },
            ],
          };
        }

        case "validate_id_card": {
          // 验证参数
          const validated = ValidateIdCardSchema.parse(args);
          const { idCard } = validated;

          // 验证身份证号
          const isValid = validateIdCard(idCard);

          const response = {
            success: true,
            idCard: idCard,
            valid: isValid,
            message: isValid
              ? "身份证号格式正确，校验码验证通过"
              : "身份证号格式错误或校验码不正确",
          };

          logToolCall("validate_id_card", validated, response);

          // 返回结果
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(response, null, 2),
              },
            ],
          };
        }

        case "parse_id_card": {
          // 验证参数
          const validated = ParseIdCardSchema.parse(args);
          const { idCard } = validated;

          // 解析身份证号
          const info = parseIdCard(idCard);
          const areaResolved = resolveAreaInfo(info.areaCode || idCard.substring(0, 6));

          if (!info.valid) {
            const response = {
              success: false,
              idCard: idCard,
              message: "身份证号格式错误或校验码不正确",
            };

            logToolCall("parse_id_card", validated, response);

            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(response, null, 2),
                },
              ],
            };
          }

          const response = {
            success: true,
            idCard: idCard,
            info: {
              areaCode: info.areaCode,
              areaProvince: info.areaProvince ?? areaResolved.province,
              areaCity: info.areaCity ?? areaResolved.city,
              areaDistrict: info.areaDistrict ?? areaResolved.district,
              areaName: info.areaName ?? areaResolved.full,
              birthDate: info.birthDate,
              age: info.age,
              gender: info.gender === "male" ? "男" : "女",
              checkCode: info.checkCode,
            },
            message: "身份证号解析成功",
          };

          logToolCall("parse_id_card", validated, response);

          // 返回解析结果
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(response, null, 2),
              },
            ],
          };
        }

        case "getThreeElements": {
          const validated = GetThreeElementsSchema.parse(args);
          const response = getThreeElements();
          logToolCall("getThreeElements", validated, response);
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    success: true,
                    ...response,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        case "getFourElements": {
          const validated = GetFourElementsSchema.parse(args);
          const response = getFourElements();
          logToolCall("getFourElements", validated, response);
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    success: true,
                    ...response,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        default:
          throw new Error(`未知工具: ${name}`);
      }
    } catch (error) {
      // 错误处理
      const errorMessage = error instanceof Error ? error.message : String(error);

      logToolCall(
        name,
        args,
        {
          success: false,
          error: errorMessage,
          message: `工具 ${name} 执行失败`,
        }
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                success: false,
                error: errorMessage,
                message: `工具 ${name} 执行失败`,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  });

  return server;
}

/**
 * 启动服务器
 */
async function main() {
  const useSSE =
    (process.env.MCP_TRANSPORT || "").toLowerCase() === "sse" ||
    (process.env.SSE || "").toLowerCase() === "true";

  if (useSSE) {
    await startSseServer();
    return;
  }

  await startStdioServer();
}

/**
 * 以 stdio 方式启动（原有模式）
 */
async function startStdioServer() {
  const server = createIdCardServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // 使用 stderr 输出启动信息，避免污染 stdout
  console.error("中国身份证号生成 MCP 服务已启动！（stdio）");
  console.error(`版本: ${SERVER_VERSION}`);
  console.error("提供的工具:");
  console.error("  - generate_id_card: 生成身份证号");
  console.error("  - validate_id_card: 验证身份证号");
  console.error("  - parse_id_card: 解析身份证号");
}

/**
 * 以 SSE 方式启动（HTTP + Server-Sent Events）
 */
async function startSseServer() {
  const app = express();
  const transports: Record<string, SSEServerTransport> = {};

  app.get(SSE_PATH, async (_req: Request, res: Response) => {
    const transport = new SSEServerTransport(SSE_POST_PATH, res, {
      enableDnsRebindingProtection: SSE_DNS_PROTECTION,
      allowedHosts: SSE_ALLOWED_HOSTS.length ? SSE_ALLOWED_HOSTS : undefined,
      allowedOrigins: SSE_ALLOWED_ORIGINS.length ? SSE_ALLOWED_ORIGINS : undefined,
    });
    transports[transport.sessionId] = transport;
    res.on("close", () => {
      delete transports[transport.sessionId];
    });

    const server = createIdCardServer();
    await server.connect(transport);
    console.error(
      `建立新的 SSE 会话，sessionId=${transport.sessionId}, post=${SSE_POST_PATH}`
    );
  });

  app.post(SSE_POST_PATH, async (req: Request, res: Response) => {
    const sessionId = (req.query.sessionId as string) || "";
    const transport = transports[sessionId];
    if (!transport) {
      res.status(400).send("无效的 sessionId");
      return;
    }
    await transport.handlePostMessage(req, res, req.body);
  });

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
      status: "healthy",
      transport: "sse",
      version: SERVER_VERSION,
      sessions: Object.keys(transports).length,
    });
  });

  app.listen(DEFAULT_PORT, DEFAULT_HOST, () => {
    console.error(
      `中国身份证号生成 MCP 服务已启动！（sse）http://${DEFAULT_HOST}:${DEFAULT_PORT}${SSE_PATH}`
    );
  });
}

main().catch((error) => {
  console.error("启动服务器时发生错误:", error);
  process.exit(1);
});

