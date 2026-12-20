#!/bin/bash
# usage: gen.sh name "prompt"  -> pack/name.png
cd /tmp/claude-0/s/602608133523/scratchpad/gpt
STYLE="Match exactly the painterly soft-3D storybook style, warm palette and soft lighting of the attached reference images (a cozy cat-town mobile game)."
timeout 900 codex exec --skip-git-repo-check -m gpt-6.3-astra -s workspace-write "Use your image generation tool to create ONE image. $2 $STYLE No text, no letters, no watermark. Then copy the generated PNG to $(pwd)/pack/$1.png and reply DONE." -i ref_bakery.webp ref_florist.webp ref_keeper.webp > pack/$1.log 2>&1
ls -la pack/$1.png >> pack/$1.log 2>&1
