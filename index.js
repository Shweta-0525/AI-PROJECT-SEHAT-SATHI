let boxes=document.querySelectorAll(".box");
let resetbtn=document.querySelector("#reset");
let msgbtn=document.querySelector(".msg-container");
let msg=document.querySelector("#msg");
let newGame=document.querySelector("#newbtn");
let turnO=true;
const winningpattern=[
    [0,1,2],
    [3,4,5],
    [6,7,8],
    [0,3,6],
    [1,4,7],
    [2,5,8],
    [0,4,8],
    [2,4,6],
];
boxes.forEach((box)=>{
    box.addEventListener("click",()=>{
        console.log("box has clicked");
        if(turnO){
            box.innerText="O";
            turnO=false
            }else{
            box.innerText="X";
            turnO=true;
        };
        box.disabled=true;
        checkwinner();
    });
});
const resetBtn =()=>{
    turnO=true;
    enabledboxes();
    msgbtn.classList.add("hide");
}
const disablebtn=()=>{
    for( let box of boxes){
        box.disabled=true;

    }
const enableboxes=()=>{
    for(let box of boxes){
        box.disabled=false;
        box.innerText="";
    }
}
};
const showwinner=( winner)=>{
    msg.innerHTML=`congratulation, winner is ${winner}`;
    msgbtn.classList.remove("hide");
    disablebtn();
};
const checkwinner=()=>{
    for(pattern of winningpattern){
        let pos1 =boxes[pattern[0]].innerText;
        let pos2 =boxes[pattern[1]].innerText;
        let pos3 =boxes[pattern[2]].innerText;       
        if(pos1!="" && pos2!="" && pos3!=""){
            if(pos1===pos2 && pos2===pos3){
                console.log("winner", pos1);
                showwinner(pos1);
            };
            
        } ;
    };
};
resetbtn.addEventListener("click", resetBtn);
newGame.addEventListener("click" ,resetBtn);