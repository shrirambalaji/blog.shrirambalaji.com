Desparately seeking patterns

- y = w1x1 + w2x2


w1, w2 are the weights, for alets say givenm some value of x2 and x2, we can calcualte the value of y, lets sya x1 - 5, x2 = 3. 

###
###

### The First artificial neutron (1943)
###

Warren mcculloch, was researching neuroanatomy of the monkey hbrains. turing, betrarnd russell alread ywere suggesting connection between computation and logic. 

mcuclloch though if brain is computational device, hwhats the logicit implements? 

dendrites asre the input receivers for a neruon -=> cell body performs compute => sends via axon => axon terminals, where it is interlinked t othe dendrites of nearbvy neurons, hence the bio neuiral network. 

mc-pitts, x1 and x2 are binary.

sum = x1 + x2, if sum >= theta, y = 1, else y = 0. simple logic. 

generliazing this for a function g(x) => xwhere x is set of inputs x1...xn and its sum. 

f(g(x)) = 0 if g(x) < theta, and f(g(x)))

this is the fundamental mathematicla description of n articial neuron. playing with the value of theata allows us to design an AND ./  OR gates. for AND, x1 and x2 should be 1. 

main drawback was the above: theta could NOT  be learnt, only pre-conceived.  This was also called as the "MCP Model"

  ### The perceptron (1958)

Rosenblatt's perceptron is an augmentation of the MCP imued with a learning algortihm. fundamentally, the difference comes from allowing the inputs to NOT be binarym, but any value, ie. x1 and x2 can be any value. 

These inputs are multiplied by their corresponmding wieghts, so what we have now is not a sum, but a **weighted sum**  

sum = w1.x1 + w2.x2 + b; if sum > 0 ? y = 1: y = -1

so y = f(g(x) is either -1 or 1. 
