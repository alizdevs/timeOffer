import { z } from "zod";

export class ToolError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "ToolError";
    this.code = code;
  }
}

export interface ToolFailure {
  success: false;
  error: string;
  code:string
}

export const toolFailureSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  code: z.string(),
})


export function toToolFailure(error:unknown): ToolFailure {
    if(error instanceof ToolError) {
        return {
            success: false,
            error: error.message,
            code: error.code
        }
    }
   console.error('[admin-ai-tool-error]', error)
   return {
     success: false,
     error:'Something went wrong while performing this operation',
     code:'INTERNAL_ERROR'
   }
}