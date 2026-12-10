#!/bin/bash

# Keep using Bash without macOS's zsh migration notice.
export BASH_SILENCE_DEPRECATION_WARNING=1

# Omarchy environment (OMARCHY_PATH + PATH), needed even for non-interactive shells
[[ -r /usr/share/omarchy/default/bash/env-bootstrap ]] && source /usr/share/omarchy/default/bash/env-bootstrap

# If not running interactively, don't do anything
case $- in
*i*) ;;
*) return ;;
esac

# Add Omarchy default bash if installed
[ -f "$HOME/.local/share/omarchy/default/bashrc" ] && . "$HOME/.local/share/omarchy/default/bashrc"

__current_hostname=$(hostname -s)

if [[ $__bashrc_bench ]]; then
  __total_time=0
fi

for i in ~/.bashrc.d/*.sh; do
  if [[ "$(basename "$i")" =~ \.([^.]+)\.sh$ ]]; then
    __file_hostname=${BASH_REMATCH[1]}

    if [[ "$__file_hostname" != "$__current_hostname" ]]; then
      continue
    fi
  fi

  if [[ $__bashrc_bench ]]; then
    __time_file=$(mktemp)

    { time -p . "$i"; } 2>"$__time_file"

    elapsed_time=$(grep '^real' "$__time_file" | cut -d' ' -f2)
    rm "$__time_file"

    echo "$(basename "$i"): ${elapsed_time:-0}s"
    __total_time=$(echo "$__total_time + ${elapsed_time:-0}" | bc)
  else
    . "$i"
  fi
done

if [[ $__bashrc_bench ]]; then
  echo "-------------------------"
  echo "Total sourcing time: ${__total_time}s"
fi

unset i
unset __current_hostname
unset __file_hostname
unset __total_time
unset __time_file
unset elapsed_time

# Added by LM Studio CLI (lms)
export PATH="$PATH:/Users/davafons/.lmstudio/bin"
# End of LM Studio CLI section

# >>> grok installer >>>
export PATH="$HOME/.grok/bin:$PATH"
[[ -r "$HOME/.grok/completions/bash/grok.bash" ]] && source "$HOME/.grok/completions/bash/grok.bash"
# <<< grok installer <<<
[[ -f "$HOME/.cargo/env" ]] && . "$HOME/.cargo/env"



# Added by Antigravity CLI installer
export PATH="/Users/davafons/.local/bin:$PATH"
