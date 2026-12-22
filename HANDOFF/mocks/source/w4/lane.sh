export Q=$1 SP=$2 T=2;shift 2
for j in "$@";do ../../bv/bin/python web3d.py $j > "f-${j// /_}.log" 2>&1;done
