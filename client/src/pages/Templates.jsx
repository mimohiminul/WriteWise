// client/src/pages/Templates.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/Sidebar';
import { createDocument } from '../services/api';
import './Templates.css';

const Templates = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  // =========================================================
  // TEMPLATE DATA
  // =========================================================

  const templates = [
    // ===== Academic Templates =====
    {
      id: 'academic-essay',
      title: 'Academic Essay',
      category: 'academic',
      icon: '📝',
      color: '#4f46e5',
      description:
        'Standard academic essay structure with introduction, body paragraphs, and conclusion.',
      content: `# Essay Title

## Introduction
[Write your introduction here. Hook the reader, provide background information, and state your thesis.]

## Body Paragraph 1
[Topic sentence]
[Supporting evidence/example]
[Analysis/explanation]
[Concluding sentence]

## Body Paragraph 2
[Topic sentence]
[Supporting evidence/example]
[Analysis/explanation]
[Concluding sentence]

## Body Paragraph 3
[Topic sentence]
[Supporting evidence/example]
[Analysis/explanation]
[Concluding sentence]

## Conclusion
[Restate thesis]
[Summarize main points]
[Final thought/call to action]

## References
- [Author, Year, Title, Publisher]`,
    },

    {
      id: 'research-paper',
      title: 'Research Paper',
      category: 'academic',
      icon: '🔬',
      color: '#7c3aed',
      description:
        'Comprehensive research paper template with abstract, methodology, results, and discussion.',
      content: `# Research Paper Title

## Abstract
[Brief summary of your research: purpose, methods, key findings, and conclusions]

## 1. Introduction
### 1.1 Background
[Context and background information]

### 1.2 Problem Statement
[Clear statement of the problem being addressed]

### 1.3 Research Questions
- [Question 1]
- [Question 2]
- [Question 3]

### 1.4 Objectives
- [Objective 1]
- [Objective 2]
- [Objective 3]

## 2. Literature Review
[Summary of existing research and gaps]

## 3. Methodology
### 3.1 Research Design
[Description of research approach]

### 3.2 Participants/Sample
[Description of participants or sample]

### 3.3 Data Collection
[Methods used to collect data]

### 3.4 Data Analysis
[Methods used to analyze data]

## 4. Results
[Presentation of findings]

## 5. Discussion
[Interpretation of results and implications]

## 6. Conclusion
[Summary and recommendations]

## References
- [Reference 1]
- [Reference 2]
- [Reference 3]`,
    },

    {
      id: 'lab-report',
      title: 'Lab Report',
      category: 'academic',
      icon: '🧪',
      color: '#059669',
      description:
        'Scientific lab report template for experiments and research.',
      content: `# Lab Report: [Experiment Title]

## Date
[Date of experiment]

## Objective
[What was the purpose of this experiment?]

## Hypothesis
[Your hypothesis or prediction]

## Materials
- [Material 1]
- [Material 2]
- [Material 3]

## Procedure
1. [Step 1]
2. [Step 2]
3. [Step 3]
4. [Step 4]
5. [Step 5]

## Observations/Data
[Record your observations and data here]

## Results
[Analyze your data and present results]

## Discussion
[Interpret the results, discuss errors, and explain findings]

## Conclusion
[Summarize findings and their implications]`,
    },

    {
      id: 'literature-review',
      title: 'Literature Review',
      category: 'academic',
      icon: '📚',
      color: '#d97706',
      description:
        'Template for synthesizing and reviewing academic literature.',
      content: `# Literature Review: [Topic]

## 1. Introduction
[Overview of the topic and its significance]
[Purpose of the literature review]

## 2. Thematic Sections

### 2.1 [Theme 1]
[Summary of key literature on this theme]
[Key findings and debates]

### 2.2 [Theme 2]
[Summary of key literature on this theme]
[Key findings and debates]

### 2.3 [Theme 3]
[Summary of key literature on this theme]
[Key findings and debates]

## 3. Gaps in the Literature
[Identify areas needing further research]

## 4. Conclusion
[Summary of findings and implications]

## References
- [Reference 1]
- [Reference 2]
- [Reference 3]`,
    },

    {
      id: 'thesis-dissertation',
      title: 'Thesis/Dissertation',
      category: 'academic',
      icon: '🎓',
      color: '#dc2626',
      description:
        'Complete thesis or dissertation template for graduate students.',
      content: `# Thesis/Dissertation Title

## Abstract
[Comprehensive summary of the entire work]

## Acknowledgements
[People and organizations to thank]

## Table of Contents
[Auto-generated]

## List of Figures
[Auto-generated]

## List of Tables
[Auto-generated]

## Chapter 1: Introduction
### 1.1 Background
### 1.2 Problem Statement
### 1.3 Research Questions
### 1.4 Significance of the Study
### 1.5 Scope and Limitations
### 1.6 Thesis Structure

## Chapter 2: Literature Review
### 2.1 [Theme 1]
### 2.2 [Theme 2]
### 2.3 [Theme 3]
### 2.4 Theoretical Framework
### 2.5 Conceptual Framework

## Chapter 3: Methodology
### 3.1 Research Design
### 3.2 Population and Sample
### 3.3 Data Collection
### 3.4 Data Analysis
### 3.5 Ethical Considerations

## Chapter 4: Findings
### 4.1 [Finding 1]
### 4.2 [Finding 2]
### 4.3 [Finding 3]

## Chapter 5: Discussion
### 5.1 [Theme 1]
### 5.2 [Theme 2]
### 5.3 [Theme 3]

## Chapter 6: Conclusion
### 6.1 Summary of Findings
### 6.2 Contributions
### 6.3 Recommendations
### 6.4 Future Research

## References
[List of all references]

## Appendices
### Appendix A: [Instrument/Survey]
### Appendix B: [Data]`,
    },

    // ===== Business Templates =====
    {
      id: 'business-plan',
      title: 'Business Plan',
      category: 'business',
      icon: '📊',
      color: '#2563eb',
      description:
        'Complete business plan template for startups and entrepreneurs.',
      content: `# Business Plan: [Business Name]

## Executive Summary
[Concise overview of your business, mission, product/service, and financial highlights]

## Company Description
[Detailed description of your company, including mission, vision, and values]

## Market Analysis
### Industry Overview
[Market size, growth, and trends]

### Target Market
[Demographics, psychographics, and needs]

### Competitor Analysis
[Strengths and weaknesses of competitors]

## Organization & Management
[Organizational structure and management team]

## Product/Service Line
[Detailed description of products/services, features, and benefits]

## Marketing & Sales Strategy
[Marketing channels, pricing strategy, and sales tactics]

## Financial Plan
### Revenue Projections
[Projected income for 3-5 years]

### Expenses
[Operating expenses and startup costs]

### Break-even Analysis
[When the business becomes profitable]

## Funding Request
[How much funding is needed and how it will be used]

## Appendix
[Supporting documents]`,
    },

    {
      id: 'project-proposal',
      title: 'Project Proposal',
      category: 'business',
      icon: '📋',
      color: '#0891b2',
      description:
        'Professional project proposal template for clients and stakeholders.',
      content: `# Project Proposal: [Project Name]

## Executive Summary
[Brief overview of the project, its goals, and expected outcomes]

## Project Overview
### Background
[Context and problem statement]

### Objectives
- [Objective 1]
- [Objective 2]
- [Objective 3]

### Scope
[What is included and excluded]

## Project Plan
### Timeline
[Key milestones and deadlines]

### Deliverables
[List of expected deliverables]

### Resources
[Resources needed]

### Budget
[Estimated costs]

## Methodology
[Approach and methods to be used]

## Team
[Team members and their roles]

## Risks & Mitigation
[Potential risks and mitigation strategies]

## Success Metrics
[How success will be measured]

## Conclusion
[Summary and call to action]`,
    },

    {
      id: 'meeting-notes',
      title: 'Meeting Notes',
      category: 'business',
      icon: '📝',
      color: '#7c3aed',
      description:
        'Structured meeting notes template for effective documentation.',
      content: `# Meeting Notes: [Meeting Title]

## Date & Time
[Date and time of meeting]

## Attendees
- [Name 1]
- [Name 2]
- [Name 3]

## Agenda
1. [Agenda item 1]
2. [Agenda item 2]
3. [Agenda item 3]

## Discussion Points

### [Agenda item 1]
[Key points discussed]
[Decisions made]

### [Agenda item 2]
[Key points discussed]
[Decisions made]

### [Agenda item 3]
[Key points discussed]
[Decisions made]

## Action Items
| Task | Owner | Deadline | Status |
|------|-------|----------|--------|
| [Task 1] | [Name] | [Date] | [Pending] |
| [Task 2] | [Name] | [Date] | [Pending] |
| [Task 3] | [Name] | [Date] | [Pending] |

## Next Meeting
[Date and time of next meeting]

## Notes
[Additional notes]`,
    },

    {
      id: 'invoice',
      title: 'Invoice',
      category: 'business',
      icon: '💰',
      color: '#16a34a',
      description:
        'Professional invoice template for billing clients.',
      content: `# INVOICE

## Invoice Details
**Invoice Number:** [INV-001]
**Date:** [Date]
**Due Date:** [Date]

## From (Your Company)
[Company Name]
[Address]
[Phone]
[Email]

## Bill To
[Client Name]
[Client Address]
[Client Phone]
[Client Email]

## Items
| # | Description | Quantity | Unit Price | Total |
|---|-------------|----------|------------|-------|
| 1 | [Description 1] | [Qty] | $[Price] | $[Total] |
| 2 | [Description 2] | [Qty] | $[Price] | $[Total] |
| 3 | [Description 3] | [Qty] | $[Price] | $[Total] |

## Summary
| Subtotal | $[Subtotal] |
|----------|-------------|
| Tax ([X]%) | $[Tax] |
| **Total** | **$[Total]** |

## Payment Details
[Bank account or payment instructions]

## Terms
[Payment terms and conditions]

## Notes
[Additional notes]`,
    },

    {
      id: 'cover-letter',
      title: 'Cover Letter',
      category: 'business',
      icon: '✉️',
      color: '#dc2626',
      description:
        'Professional cover letter template for job applications.',
      content: `# [Your Name]

[Your Address] | [Your Phone] | [Your Email] | [LinkedIn URL]

## [Date]

[Hiring Manager Name]
[Hiring Manager Title]
[Company Name]
[Company Address]

## Dear [Hiring Manager Name],

## Introduction
[Paragraph 1: Introduce yourself and express enthusiasm for the position and company]

## Body Paragraph 1
[Paragraph 2: Highlight your relevant experience and achievements]

## Body Paragraph 2
[Paragraph 3: Showcase your skills and how they align with the job requirements]

## Closing
[Paragraph 4: Express gratitude and eagerness for an interview]

## Sincerely,
[Your Name]`,
    },

    // ===== Creative Templates =====
    {
      id: 'blog-post',
      title: 'Blog Post',
      category: 'creative',
      icon: '✍️',
      color: '#7c3aed',
      description:
        'Engaging blog post template for content writers.',
      content: `# [Blog Post Title]

## By [Author Name]

## Introduction
[Opening paragraph to hook the reader and introduce the topic]

## Main Content

### Section 1: [Section Title]
[Key point or idea]
[Supporting details]
[Example]

### Section 2: [Section Title]
[Key point or idea]
[Supporting details]
[Example]

### Section 3: [Section Title]
[Key point or idea]
[Supporting details]
[Example]

## Conclusion
[Summary of key points]
[Final thought or call to action]

## References
[Sources and citations]

## Call to Action
[Encourage engagement: comments, sharing, etc.]

---
*Want more content like this? Subscribe to our newsletter!*`,
    },

    {
      id: 'creative-writing',
      title: 'Creative Writing',
      category: 'creative',
      icon: '📖',
      color: '#f59e0b',
      description:
        'Template for creative writing projects and storytelling.',
      content: `# [Story Title]

## By [Author Name]

## Setting
[Time and place of the story]

## Characters
### [Character 1]
[Description, personality, and role]

### [Character 2]
[Description, personality, and role]

## Plot Outline
### Act 1: Setup
[Introduction to characters and setting]
[Inciting incident]

### Act 2: Confrontation
[Rising action]
[Complications and obstacles]

### Act 3: Resolution
[Climax]
[Falling action]
[Conclusion]

## Chapter 1
[Begin your story here...]

## Themes
[Central themes and messages]

## Tone/Mood
[Atmosphere and emotional quality]`,
    },

    {
      id: 'song-lyrics',
      title: 'Song Lyrics',
      category: 'creative',
      icon: '🎵',
      color: '#ec4899',
      description:
        'Template for writing song lyrics with structure.',
      content: `# [Song Title]

## By [Artist Name]

## Genre
[Music genre]

## Key/Tempo
[Key and tempo]

## Inspiration
[What inspired this song]

## Structure

### Verse 1
[First verse lyrics]

### Chorus
[Chorus lyrics]

### Verse 2
[Second verse lyrics]

### Chorus
[Chorus lyrics]

### Bridge
[Bridge lyrics]

### Chorus
[Final chorus]

### Outro
[Outro lyrics]

## Notes
[Additional notes and ideas]`,
    },

    {
      id: 'screenplay',
      title: 'Screenplay',
      category: 'creative',
      icon: '🎬',
      color: '#ef4444',
      description:
        'Standard screenplay template for film and TV writing.',
      content: `# [Title of Screenplay]

## Written by
[Screenwriter Name]

## Based on
[Source material, if any]

## Logline
[A one-sentence summary of your story]

## Characters
### [Character 1]
[Description]

### [Character 2]
[Description]

### [Character 3]
[Description]

## Act 1: Setup
[Write your first act here]

## Act 2: Confrontation
[Write your second act here]

## Act 3: Resolution
[Write your third act here]

## Notes
[Additional notes]`,
    },

    // ===== Personal Templates =====
    {
      id: 'journal',
      title: 'Journal Entry',
      category: 'personal',
      icon: '📓',
      color: '#8b5cf6',
      description:
        'Personal journal template for daily reflections.',
      content: `# Journal Entry: [Date]

## Mood
[Mood rating and description]

## What I'm Grateful For
1. [Gratitude 1]
2. [Gratitude 2]
3. [Gratitude 3]

## Today's Highlights
[Key positive events of the day]

## Challenges
[Challenges faced and how they were addressed]

## What I Learned
[New insights and lessons]

## Reflection
[Deep thoughts and reflections]

## Tomorrow's Goals
1. [Goal 1]
2. [Goal 2]
3. [Goal 3]

## Quote of the Day
"[Quote]" - [Author]`,
    },

    {
      id: 'weekly-planner',
      title: 'Weekly Planner',
      category: 'personal',
      icon: '📅',
      color: '#06b6d4',
      description:
        'Weekly planner template to organize your week.',
      content: `# Weekly Planner: [Week of Date]

## Focus Theme
[Theme or goal for the week]

## Sunday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Monday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Tuesday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Wednesday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Thursday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Friday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Saturday
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Notes
[Additional notes and reminders]`,
    },

    {
      id: 'to-do-list',
      title: 'To-Do List',
      category: 'personal',
      icon: '✅',
      color: '#22c55e',
      description:
        'Simple and effective to-do list template.',
      content: `# To-Do List: [Date]

## Priority Tasks
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## Secondary Tasks
- [ ] [Task 1]
- [ ] [Task 2]
- [ ] [Task 3]

## In Progress
- [ ] [Task 1]
- [ ] [Task 2]

## Completed
- [x] [Task 1]
- [x] [Task 2]

## Blockers
- [Blocking issue 1]
- [Blocking issue 2]

## Today's Goal
[Main goal for today]`,
    },
  ];

  // =========================================================
  // CATEGORIES
  // =========================================================

  const categories = ['all', ...new Set(templates.map((t) => t.category))];

  const categoryNames = {
    all: 'All Templates',
    academic: '🎓 Academic',
    business: '💼 Business',
    creative: '🎨 Creative',
    personal: '📓 Personal',
  };

  // =========================================================
  // FILTERING
  // =========================================================

  const filteredTemplates = templates.filter((template) => {
    const matchesCategory =
      selectedCategory === 'all' ||
      template.category === selectedCategory;

    const matchesSearch =
      template.title
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      template.description
        .toLowerCase()
        .includes(searchTerm.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  // =========================================================
  // CONVERT TEMPLATE CONTENT TO HTML
  // =========================================================

  // Applies the same inline formatting rules used by the preview
  // (bold, italic, [placeholder] pills) so the real document matches
  // what the user saw before clicking "Use Template".
  const processInline = (text) => {
    let result = text;
    result = result.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    result = result.replace(/\*(.*?)\*/g, '<em>$1</em>');
    result = result.replace(/\[([^\]]+)\]/g, '<span class="placeholder">[$1]</span>');
    return result;
  };

  const convertTemplateToHtml = (content) => {
    if (!content) return '';

    const lines = content.split('\n');
    const processedLines = [];
    let inList = false;
    let listKind = null; // 'checklist' | 'ul' | 'ol' — used to detect a run change
    let listTag = null;  // actual HTML tag to close: 'ul' | 'ol'

    const closeList = () => {
      if (inList) {
        processedLines.push(`</${listTag}>`);
        inList = false;
        listKind = null;
        listTag = null;
      }
    };
    let tableRows = []; // buffers consecutive table rows into ONE table

    const flushTable = () => {
      if (tableRows.length === 0) return;

      const [header, ...body] = tableRows;

      let tableHtml = '<table>';
      tableHtml += '<thead><tr>';
      header.forEach(cell => {
        tableHtml += `<th>${processInline(cell)}</th>`;
      });
      tableHtml += '</tr></thead>';

      if (body.length > 0) {
        tableHtml += '<tbody>';
        body.forEach(row => {
          tableHtml += '<tr>';
          row.forEach(cell => {
            tableHtml += `<td>${processInline(cell)}</td>`;
          });
          tableHtml += '</tr>';
        });
        tableHtml += '</tbody>';
      }

      tableHtml += '</table>';
      processedLines.push(tableHtml);
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const trimmed = line.trim();

      // Empty line - close any open list/table, and preserve the gap
      // the preview shows for blank lines.
      if (!trimmed) {
        closeList();
        flushTable();
        processedLines.push('<p class="content-spacer"><br></p>');
        continue;
      }

      // Table row: | Cell | Cell |
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        closeList();

        // Skip separator rows like |---|---|
        if (/^\|?[\s\-:|]+\|?$/.test(trimmed)) {
          continue;
        }

        const cells = trimmed.slice(1, -1).split('|').map(c => c.trim());
        tableRows.push(cells);
        continue;
      }

      // Any non-table line ends a table buffer
      flushTable();

      // Check for heading: # Heading
      if (trimmed.startsWith('# ')) {
        closeList();
        processedLines.push(`<h1>${processInline(trimmed.slice(2))}</h1>`);
        continue;
      }

      if (trimmed.startsWith('## ')) {
        closeList();
        processedLines.push(`<h2>${processInline(trimmed.slice(3))}</h2>`);
        continue;
      }

      if (trimmed.startsWith('### ')) {
        closeList();
        processedLines.push(`<h3>${processInline(trimmed.slice(4))}</h3>`);
        continue;
      }

      // Check for horizontal rule: ---
      if (/^---+$/.test(trimmed)) {
        closeList();
        processedLines.push('<hr>');
        continue;
      }

      // Check for checklist: - [ ] Task or - [x] Task
      const checklistMatch = trimmed.match(/^-\s+\[([ xX])\]\s+(.*)$/);
      if (checklistMatch) {
        if (!inList || listKind !== 'checklist') {
          closeList();
          processedLines.push('<ul class="checklist">');
          inList = true;
          listKind = 'checklist';
          listTag = 'ul';
        }
        const checked = checklistMatch[1].toLowerCase() === 'x';
        const text = checklistMatch[2];
        processedLines.push(
          `<li class="checklist-item${checked ? ' checked' : ''}"><span class="checklist-checkbox" contenteditable="false"></span><span class="checklist-text">${processInline(text)}</span></li>`
        );
        continue;
      }

      // Check for unordered list: - Item or * Item
      const unorderedMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (unorderedMatch) {
        if (!inList || listKind !== 'ul') {
          closeList();
          processedLines.push('<ul>');
          inList = true;
          listKind = 'ul';
          listTag = 'ul';
        }
        processedLines.push(`<li>${processInline(unorderedMatch[1])}</li>`);
        continue;
      }

      // Check for ordered list: 1. Item
      const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        if (!inList || listKind !== 'ol') {
          closeList();
          processedLines.push('<ol>');
          inList = true;
          listKind = 'ol';
          listTag = 'ol';
        }
        processedLines.push(`<li>${processInline(orderedMatch[1])}</li>`);
        continue;
      }

      // Close any open list for normal text
      closeList();

      // Bold "label" lines such as **Invoice Number:** ... get their own
      // class so they can be styled distinctly, matching the preview.
      if (trimmed.startsWith('**')) {
        processedLines.push(`<p class="detail-line">${processInline(trimmed)}</p>`);
        continue;
      }

      processedLines.push(`<p>${processInline(trimmed)}</p>`);
    }

    // Close any open list/table at the end
    closeList();
    flushTable();

    return processedLines.join('\n');
  };

  // =========================================================
  // CREATE DOCUMENT
  // =========================================================

  const handleUseTemplate = async (template) => {
    setLoading(true);

    try {
      // Convert markdown-like content to HTML
      const htmlContent = convertTemplateToHtml(template.content);
      
      const response = await createDocument({
        title: template.title,
        content: htmlContent,
      });

      navigate(`/editor/${response.data.id}`);
    } catch (error) {
      console.error('Error creating document from template:', error);
      alert('Failed to create document from template. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // FORMAT PREVIEW CONTENT
  // =========================================================

  const renderInlineFormatting = (text) => {
    if (!text) return null;

    const parts = text.split(
      /(\*\*.*?\*\*|\*.*?\*|\[[^\]]+\])/g
    );

    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index}>
            {part.slice(2, -2)}
          </strong>
        );
      }

      if (
        part.startsWith('*') &&
        part.endsWith('*') &&
        !part.startsWith('**')
      ) {
        return (
          <em key={index}>
            {part.slice(1, -1)}
          </em>
        );
      }

      if (part.startsWith('[') && part.endsWith(']')) {
        return (
          <span key={index} className="preview-placeholder">
            {part}
          </span>
        );
      }

      return <React.Fragment key={index}>{part}</React.Fragment>;
    });
  };

  const renderTemplateContent = (content) => {
    const lines = content.split('\n');

    const elements = [];
    let currentList = [];
    let listType = null;
    let tableRows = [];

    const flushList = () => {
      if (currentList.length === 0) return;

      const ListTag = listType === 'ordered' ? 'ol' : 'ul';

      elements.push(
        <ListTag
          key={`list-${elements.length}`}
          className={`preview-list ${listType}`}
        >
          {currentList.map((item, index) => (
            <li key={index}>
              {item.checkbox && (
                <span
                  className={`preview-checkbox ${
                    item.checked ? 'checked' : ''
                  }`}
                >
                  {item.checked ? '✓' : ''}
                </span>
              )}

              <span>{renderInlineFormatting(item.text)}</span>
            </li>
          ))}
        </ListTag>
      );

      currentList = [];
      listType = null;
    };

    const flushTable = () => {
      if (tableRows.length === 0) return;

      const header = tableRows[0];
      const body = tableRows.slice(1);

      elements.push(
        <div
          className="preview-table-wrapper"
          key={`table-${elements.length}`}
        >
          <table className="preview-table">
            <thead>
              <tr>
                {header.map((cell, index) => (
                  <th key={index}>
                    {renderInlineFormatting(cell.trim())}
                  </th>
                ))}
              </tr>
            </thead>

            {body.length > 0 && (
              <tbody>
                {body.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>
                        {renderInlineFormatting(cell.trim())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
      );

      tableRows = [];
    };

    lines.forEach((line, index) => {
      const trimmed = line.trim();

      // Empty line
      if (!trimmed) {
        flushList();
        flushTable();

        elements.push(
          <div
            className="preview-spacer"
            key={`space-${index}`}
          />
        );

        return;
      }

      // Horizontal rule
      if (/^---+$/.test(trimmed)) {
        flushList();
        flushTable();

        elements.push(
          <hr
            className="preview-divider"
            key={`divider-${index}`}
          />
        );

        return;
      }

      // Table separator row
      if (
        trimmed.startsWith('|') &&
        /^\|?[\s\-:|]+\|?$/.test(trimmed)
      ) {
        return;
      }

      // Table row
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        flushList();

        const cells = trimmed
          .slice(1, -1)
          .split('|')
          .map((cell) => cell.trim());

        tableRows.push(cells);

        return;
      }

      // If we've been building a table and this isn't a table row
      flushTable();

      // H1
      if (trimmed.startsWith('# ')) {
        flushList();

        elements.push(
          <h1
            className="preview-h1"
            key={`h1-${index}`}
          >
            {renderInlineFormatting(trimmed.slice(2))}
          </h1>
        );

        return;
      }

      // H2
      if (trimmed.startsWith('## ')) {
        flushList();

        elements.push(
          <h2
            className="preview-h2"
            key={`h2-${index}`}
          >
            {renderInlineFormatting(trimmed.slice(3))}
          </h2>
        );

        return;
      }

      // H3
      if (trimmed.startsWith('### ')) {
        flushList();

        elements.push(
          <h3
            className="preview-h3"
            key={`h3-${index}`}
          >
            {renderInlineFormatting(trimmed.slice(4))}
          </h3>
        );

        return;
      }

      // Checklist
      const checklistMatch = trimmed.match(
        /^-\s+\[([ xX])\]\s+(.*)$/
      );

      if (checklistMatch) {
        if (listType !== 'unordered-checklist') {
          flushList();
          listType = 'unordered-checklist';
        }

        currentList.push({
          text: checklistMatch[2],
          checkbox: true,
          checked: checklistMatch[1].toLowerCase() === 'x',
        });

        return;
      }

      // Unordered list
      const unorderedMatch = trimmed.match(/^[-*]\s+(.*)$/);

      if (unorderedMatch) {
        if (listType !== 'unordered') {
          flushList();
          listType = 'unordered';
        }

        currentList.push({
          text: unorderedMatch[1],
          checkbox: false,
          checked: false,
        });

        return;
      }

      // Ordered list
      const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);

      if (orderedMatch) {
        if (listType !== 'ordered') {
          flushList();
          listType = 'ordered';
        }

        currentList.push({
          text: orderedMatch[1],
          checkbox: false,
          checked: false,
        });

        return;
      }

      // Bold label lines such as **Invoice Number:** ...
      if (trimmed.startsWith('**')) {
        flushList();

        elements.push(
          <p
            className="preview-detail-line"
            key={`detail-${index}`}
          >
            {renderInlineFormatting(trimmed)}
          </p>
        );

        return;
      }

      // Normal paragraph
      flushList();

      elements.push(
        <p
          className="preview-paragraph"
          key={`paragraph-${index}`}
        >
          {renderInlineFormatting(trimmed)}
        </p>
      );
    });

    flushList();
    flushTable();

    return elements;
  };

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="app-layout">
      <Sidebar />

      <div className="main-content templates-page">

        {/* Header */}
        <div className="templates-header">
          <div className="templates-heading">
            <div className="templates-heading-icon">
              ✨
            </div>

            <div>
              <h1>Templates</h1>

              <p className="templates-subtitle">
                Start with a professionally structured template and make it your own.
              </p>
            </div>
          </div>

          <div className="templates-actions">
            <div className="search-box">
              <span className="search-icon">
                🔍
              </span>

              <input
                type="text"
                placeholder="Search templates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              {searchTerm && (
                <button
                  className="clear-search-btn"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="category-tabs">
          {categories.map((category) => (
            <button
              key={category}
              className={`category-tab ${
                selectedCategory === category ? 'active' : ''
              }`}
              onClick={() => setSelectedCategory(category)}
            >
              {categoryNames[category] || category}
            </button>
          ))}
        </div>

        {/* Template Grid */}
        <div className="templates-grid">
          {filteredTemplates.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                🔎
              </span>

              <h3>No templates found</h3>

              <p>
                Try adjusting your search or selecting another category.
              </p>

              {searchTerm && (
                <button
                  className="empty-reset-btn"
                  onClick={() => setSearchTerm('')}
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            filteredTemplates.map((template) => (
              <div
                key={template.id}
                className="template-card"
                style={{
                  '--template-color': template.color,
                }}
              >
                <div className="template-card-accent" />

                <div className="template-card-header">
                  <div
                    className="template-icon"
                    style={{
                      background: `linear-gradient(135deg, ${template.color}, ${template.color}cc)`,
                    }}
                  >
                    {template.icon}
                  </div>

                  <button
                    className="template-preview-btn"
                    onClick={() => setPreviewTemplate(template)}
                    title="Preview template"
                    aria-label={`Preview ${template.title}`}
                  >
                    <span>👁</span>
                  </button>
                </div>

                <div className="template-card-content">
                  <div className="template-category">
                    <span
                      className="category-badge"
                      style={{
                        background: `${template.color}12`,
                        color: template.color,
                        borderColor: `${template.color}25`,
                      }}
                    >
                      {template.category}
                    </span>
                  </div>

                  <h3 className="template-title">
                    {template.title}
                  </h3>

                  <p className="template-description">
                    {template.description}
                  </p>
                </div>

                <div className="template-card-footer">
                  <button
                    className="template-use-btn"
                    onClick={() => handleUseTemplate(template)}
                    disabled={loading}
                    style={{
                      '--button-color': template.color,
                    }}
                  >
                    {loading ? (
                      <>
                        <span className="button-spinner" />
                        Creating...
                      </>
                    ) : (
                      <>
                        Use Template
                        <span className="button-arrow">→</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="templates-footer">
          <span>
            Showing{' '}
            <strong>{filteredTemplates.length}</strong>{' '}
            of{' '}
            <strong>{templates.length}</strong>{' '}
            templates
          </span>
        </div>

        {/* Preview Modal */}
        {previewTemplate && (
          <div
            className="preview-modal-overlay"
            onClick={() => setPreviewTemplate(null)}
          >
            <div
              className="preview-modal"
              onClick={(e) => e.stopPropagation()}
            >

              {/* Modal Header */}
              <div className="preview-modal-header">
                <div className="preview-title">
                  <div
                    className="preview-icon"
                    style={{
                      background: `linear-gradient(135deg, ${previewTemplate.color}, ${previewTemplate.color}cc)`,
                    }}
                  >
                    {previewTemplate.icon}
                  </div>

                  <div>
                    <span className="preview-eyebrow">
                      Template Preview
                    </span>

                    <h2>
                      {previewTemplate.title}
                    </h2>
                  </div>
                </div>

                <button
                  className="preview-close-btn"
                  onClick={() => setPreviewTemplate(null)}
                  aria-label="Close preview"
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="preview-modal-body">

                <div className="preview-meta">
                  <span
                    className="preview-category"
                    style={{
                      color: previewTemplate.color,
                      background: `${previewTemplate.color}12`,
                      borderColor: `${previewTemplate.color}25`,
                    }}
                  >
                    {previewTemplate.category}
                  </span>

                  <p className="preview-description">
                    {previewTemplate.description}
                  </p>
                </div>

                {/* Document Paper */}
                <div className="preview-document">
                  <div className="document-paper">
                    <div
                      className="document-top-line"
                      style={{
                        background: previewTemplate.color,
                      }}
                    />

                    <div className="document-content">
                      {renderTemplateContent(
                        previewTemplate.content
                      )}
                    </div>

                    <div className="document-page-footer">
                      <span>
                        {previewTemplate.title}
                      </span>

                      <span>
                        Template Preview
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="preview-modal-footer">
                <button
                  className="preview-cancel-btn"
                  onClick={() => setPreviewTemplate(null)}
                >
                  Close
                </button>

                <button
                  className="preview-use-btn"
                  onClick={() => {
                    setPreviewTemplate(null);
                    handleUseTemplate(previewTemplate);
                  }}
                  disabled={loading}
                  style={{
                    '--button-color': previewTemplate.color,
                  }}
                >
                  {loading ? (
                    <>
                      <span className="button-spinner" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Use This Template
                      <span>→</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Templates;