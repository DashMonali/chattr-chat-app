import React, { useContext, useState } from 'react'
import Sidebar from '../components/Sidebar'
import ChatContainer from '../components/ChatContainer'
import RightSidebar from '../components/RightSidebar'
import { ChatContext } from '../../context/ChatContext'

const HomePage = () => {
    const { selectedUser } = useContext(ChatContext);

    return (
        <div className="w-full h-screen flex items-center justify-center">
            <div
                className={`backdrop-blur-xl border-2 border-gray-600 rounded-2xl overflow-hidden
                grid grid-cols-1 relative
                ${selectedUser ? 'md:grid-cols-[1fr_1.5fr_1fr] xl:grid-cols-[1fr_2fr_1fr]' : 'md:grid-cols-2'}
                w-[90%] max-w-[1200px] h-[85vh]`}>
                <Sidebar />
                <ChatContainer />
                <RightSidebar />
            </div>
        </div>
    )
}

export default HomePage
