// --- NEW TICKET CONTEXT ENDPOINT IMPLEMENTATION ---

import { PrismaClient, ActiveTicketInstance } from '@prisma/client';
// ... (other imports)

const prisma = new PrismaClient(); // Assume global access or dependency injection handles this

/**
 * @route POST /api/v1/context
 * @description Fetches the full context object required to render a working ticket workspace in the UI.
 *              This payload is consumed by the TicketTerminal component.
 * @param {object} body - { companySlug: string, ticketId: string }
 * @returns {Promise<object>} Structured JSON containing all necessary data for rendering (Context Pane, File Tree structure, etc.)
 */
export const getTicketContext = async (req: Request, res: Response) => {
  const { companySlug, ticketId } = req.body;

  if (!companySlug || !ticketId) {
    return res.status(400).json({ error: "Missing required fields: companySlug and ticketId." });
  }

  try {
    // 1. Fetch the active instance (The single source of truth for this session/user's work on this ticket)
    const activeInstance = await prisma.activeTicketInstance.findFirst({
      where: {
        companyId: companySlug, // Assuming Company ID can be derived from slug or provided in body
        slug: ticketId,
      },
      include: {
        user: true,
        template: {
          select: { title, description, type, priority }
        }
      }
    });

    if (!activeInstance) {
      return res.status(404).json({ error: "No active ticket found for this company and ID." });
    }

    // 2. Fetch all required related context data (The Scaffold/Artifacts)
    const scaffoldData = await getTicketScaffold(activeInstance);

    // 3. Structure the final response payload for the frontend consumption
    const contextPayload = {
      success: true,
      companySlug: activeInstance.companyId, // Use actual ID here
      ticketMetadata: {
        id: activeInstance.id,
        title: activeInstance.template.title,
        type: activeInstance.template.type,
        priority: activeInstance.template.priority,
        description: 'Detailed description fetched from the template.', // Use actual field if available
      },
      // This structure MUST match what the frontend Terminal component expects!
      contextArtifacts: scaffoldData.artifacts,
    };

    res.json(contextPayload);

  } catch (error) {
    console.error("Error fetching ticket context:", error);
    res.status(500).json({ error: "Failed to load ticket context due to a backend error." });
  }
};

/**
 * Dummy function stub: In production, this would query ContentLoader and other services.
 */
async function getTicketScaffold(instance: ActiveTicketInstance) {
    // Placeholder for complex logic that reads company standards/templates based on instance.companyId
    return {
        artifacts: {
            requiredFiles: [
                { path: 'data-cards/sentiment-v1.md', requiredByGate: 'GATE_2' },
                { path: 'src/run-baseline.py', requiredByGate: 'GATE_3' }
            ],
            // This array structures the File Tree view for the frontend component
            fileTreeStructure: {
                type: 'object', // Use a simple object structure that mirrors directories/files
                children: [
                    { name: 'data-cards', type: 'directory', children: [] },
                    { name: 'src', type: 'directory', children: [{name: 'run-baseline.py', type: 'file'}] }
                ]
            }
        }
    };
}

// Export the endpoint handler to be mounted in apps/api/src/routes/index.ts
export { getTicketContext };