// Scenarios panel - stub for Phase 4
import { getState } from '../state.js';

export function renderScenarios() {
  const container = document.getElementById('panel-scenarios');
  if (!container) return;

  const content = container.querySelector('.scenarios-content');
  content.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">&#x1F914;</div>
      <p>Scenario comparison coming soon. You'll be able to create "what if" scenarios and compare them side by side.</p>
      <div class="text-sm text-muted" style="max-width: 400px; margin: 0 auto;">
        Examples: "Stay Guard vs. Separate", "Pay off debt aggressively vs. invest", "Subspecialize vs. General Practice"
      </div>
    </div>
  `;
}
