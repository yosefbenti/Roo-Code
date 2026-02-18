// hookEngine.ts
import { preHook, IntentContext } from "./prehooks"
import { postHook } from "./posthooks"

export interface ToolArgs {
	intent_id?: string
	path?: string
	[key: string]: any // allow extra tool-specific args
}

export interface ToolExecutionResult {
	success: boolean
	output?: any
	error?: any
}

/**
 * Main engine to run a tool with pre/post hooks
 * @param toolName Name of the tool (e.g., 'write_file', 'exec_command')
 * @param args Arguments for the tool, including intent_id and path
 * @param toolFn Actual function executing the tool
 */
export async function runWithHooks(
	toolName: string,
	args: ToolArgs,
	toolFn: (args: ToolArgs) => Promise<any>,
): Promise<ToolExecutionResult> {
	let context: IntentContext | null = null
	let result: ToolExecutionResult = { success: false }

	try {
		// Pre-Hook: Validate intent and scope
		context = preHook(toolName, args)

		// Execute the actual tool
		const output = await toolFn(args)
		result = { success: true, output }

		return result
	} catch (err: any) {
		result = { success: false, error: err }
		throw err
	} finally {
		try {
			// Post-Hook: Log execution and optionally check path modifications
			postHook(toolName, args, result.success)
		} catch (postErr) {
			console.error("Post-Hook Error:", postErr)
		}
	}
}
