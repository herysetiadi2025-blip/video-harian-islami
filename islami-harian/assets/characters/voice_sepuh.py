"""Pak Hasan voice polish (user 5 Dec: no rasp, no tremor): clean, slightly slower (0.95) and lower (-1 semitone,
formants preserved) so it sounds older but stays clear. Usage: python3 voice_sepuh.py in.wav out.wav
Apply per scene wav BEFORE building the timeline (it changes duration)."""
import sys, subprocess
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', sys.argv[1], '-af',
                'aresample=48000,rubberband=pitch=0.94:tempo=0.95:formant=preserved:pitchq=quality', sys.argv[2]], check=True)
