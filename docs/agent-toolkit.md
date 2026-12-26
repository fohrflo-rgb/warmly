# The AWS Amplify skill in this project

Warmly was built with Claude Code and the AWS Amplify skill (version 3) from the AWS Agent Toolkit. The skill was installed on 23 December 2026, before the first line of the backend was written:

    aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code --region us-east-1

    $ aws agent-toolkit list-installed-skills --output json
    {
        "skills": [
            {
                "agent": "Claude Code",
                "name": "aws-amplify",
                "path": ".toolkit/.claude/skills/aws-amplify/SKILL.md"
            }
        ]
    }

    $ cat .toolkit/.claude/skills/aws-amplify/.aws-skill-metadata
    {"version": "v3"}

(The path is shortened to the project folder. The skill itself is not part of this repository; the first command fetches it.)

What it changed here:

- `amplify.jsonc` and `aws amplifygen3`: the skill sends new apps to Amplify Gen 3.
- `aws amplifygen3 local run`: Postgres, API and page on one computer, before there was an AWS account.
- `migrations/`: the table has row level security, no policies and no grants. Three functions are the only way in.
- `aws amplifygen3 deploy -e preview`, a walk through the whole page in a real browser (`e2e/flow.mjs`), and only then `-e production`.
